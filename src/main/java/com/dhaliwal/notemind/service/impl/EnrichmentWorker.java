package com.dhaliwal.notemind.service.impl;

import com.dhaliwal.notemind.dto.AINoteResponse;
import com.dhaliwal.notemind.entity.Note;
import com.dhaliwal.notemind.entity.type.SummaryType;
import com.dhaliwal.notemind.repository.NoteRepository;
import com.dhaliwal.notemind.repository.TagRepository;
import com.dhaliwal.notemind.service.AIService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.UUID;

/** PostgreSQL holds the pending work. Only the claim and the final write take row locks. */
@Component
@EnableScheduling
@RequiredArgsConstructor
@Slf4j
public class EnrichmentWorker {
    private final NoteRepository notes;
    private final TagRepository tags;
    private final AIService ai;
    private final TransactionTemplate transactions;
    private final CacheManager caches;

    record Job(Long id, Long owner, UUID revision, String title, String content, String image, SummaryType type) {}

    @Scheduled(fixedDelayString = "${notemind.enrichment.poll-ms:1500}",
               initialDelayString = "${notemind.enrichment.poll-ms:1500}")
    public void processNext() {
        Job job = transactions.execute(tx -> notes.claimDueEnrichment().map(note -> {
            // A stopped process releases the job for another attempt after the lease.
            note.setEnrichmentDue(Instant.now().plusSeconds(180));
            return new Job(note.getId(), note.getUser().getId(), note.getEnrichmentJob(),
                    note.getTitle(), note.getContent(), note.getImageUrl(), note.getSummaryType());
        }).orElse(null));
        if (job == null) return;

        AINoteResponse result;
        try {
            result = ai.getAIResponse(job.title(), job.content(), job.image(), job.type());
        } catch (RuntimeException error) {
            log.warn("Summary provider failed for note {} ({})", job.id(), error.getClass().getSimpleName());
            result = null;
        }
        try {
            finish(job, result);
        } catch (RuntimeException failure) {
            // A failed tag insert must not keep an otherwise saved note pending forever.
            log.warn("Could not persist enrichment for note {}", job.id());
            finish(job, null);
        }
        evict("notes", job.id() + ":" + job.owner());
        evict("userNotes", job.owner());
        evict("userFoldersWithNotes", job.owner());
    }

    private void finish(Job job, AINoteResponse response) {
        transactions.executeWithoutResult(tx -> notes.lockForEnrichment(job.id())
                .filter(note -> job.revision().equals(note.getEnrichmentJob()))
                .filter(note -> job.owner().equals(note.getUser().getId()))
                .ifPresent(note -> {
                    NotesServiceImpl.applyResponse(note, job.type(), response, tags);
                    note.setEnrichmentJob(null);
                    note.setEnrichmentDue(null);
                }));
    }

    private void evict(String name, Object key) {
        Cache cache = caches.getCache(name);
        if (cache != null) cache.evict(key);
    }
}
