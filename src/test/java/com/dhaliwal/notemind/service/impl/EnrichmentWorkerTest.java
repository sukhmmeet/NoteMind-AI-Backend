package com.dhaliwal.notemind.service.impl;

import com.dhaliwal.notemind.dto.AINoteResponse;
import com.dhaliwal.notemind.entity.Note;
import com.dhaliwal.notemind.entity.User;
import com.dhaliwal.notemind.entity.type.SummaryType;
import com.dhaliwal.notemind.repository.NoteRepository;
import com.dhaliwal.notemind.repository.TagRepository;
import com.dhaliwal.notemind.service.AIService;
import org.junit.jupiter.api.Test;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class EnrichmentWorkerTest {
    private final NoteRepository notes = mock(NoteRepository.class);
    private final AIService ai = mock(AIService.class);
    private final ConcurrentMapCacheManager caches = new ConcurrentMapCacheManager();
    private final EnrichmentWorker worker = new EnrichmentWorker(notes, mock(TagRepository.class), ai,
            new TransactionTemplate(mock(PlatformTransactionManager.class)), caches);
    private final Note note = Note.builder().id(42L).user(User.builder().id(7L).build())
            .title("Title").content("First").enrichmentJob(UUID.randomUUID()).build();

    private void ready() {
        when(notes.claimDueEnrichment()).thenReturn(Optional.of(note));
        when(notes.lockForEnrichment(42L)).thenReturn(Optional.of(note));
    }

    @Test void emptyQueueSkipsProvider() {
        worker.processNext();
        verifyNoInteractions(ai);
    }

    @Test void persistsSummaryAndInvalidatesCaches() {
        ready();
        var response = new AINoteResponse();
        response.setSummary("Result");
        response.setTags(List.of());
        when(ai.getAIResponse("Title", "First", null, SummaryType.SHORT)).thenReturn(response);
        caches.getCache("notes").put("42:7", "pending");
        caches.getCache("userFoldersWithNotes").put(7L, "pending");
        worker.processNext();
        assertEquals("Result", note.getSummary());
        assertNull(note.getEnrichmentJob());
        assertNull(note.getEnrichmentDue());
        assertNull(caches.getCache("notes").get("42:7"));
        assertNull(caches.getCache("userFoldersWithNotes").get(7L));
    }

    @Test void newerEditWins() {
        ready();
        UUID latest = UUID.randomUUID();
        when(ai.getAIResponse("Title", "First", null, SummaryType.SHORT)).thenAnswer(call -> {
            note.setContent("Second");
            note.setEnrichmentJob(latest);
            return null;
        });
        worker.processNext();
        assertEquals(latest, note.getEnrichmentJob());
        assertNull(note.getSummary());
        assertEquals("Second", note.getContent());
    }

    @Test void providerFailureLeavesTextIntact() {
        ready();
        when(ai.getAIResponse("Title", "First", null, SummaryType.SHORT)).thenThrow(new RuntimeException());
        worker.processNext();
        assertNull(note.getEnrichmentJob());
        assertEquals("First", note.getContent());
        assertTrue(note.getSummary().contains("unavailable"));
    }
}
