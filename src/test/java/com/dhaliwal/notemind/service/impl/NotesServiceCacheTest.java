package com.dhaliwal.notemind.service.impl;

import com.dhaliwal.notemind.dto.NoteDto;
import com.dhaliwal.notemind.entity.Note;
import com.dhaliwal.notemind.entity.User;
import com.dhaliwal.notemind.exception.NoteNotFoundException;
import com.dhaliwal.notemind.mapper.NoteMapper;
import com.dhaliwal.notemind.repository.FolderRepository;
import com.dhaliwal.notemind.repository.NoteRepository;
import com.dhaliwal.notemind.repository.TagRepository;
import com.dhaliwal.notemind.repository.UserRepository;
import com.dhaliwal.notemind.security.util.SecurityUtils;
import com.dhaliwal.notemind.service.AIService;
import com.dhaliwal.notemind.service.ImageManagerService;
import com.dhaliwal.notemind.service.NotesService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.Pageable;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@SpringJUnitConfig(NotesServiceCacheTest.Config.class)
class NotesServiceCacheTest {

    @Autowired
    private NotesService notesService;

    @Autowired
    private NoteRepository noteRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SecurityUtils securityUtils;

    @Test
    void noteListMethodsAreNotCachedWithTheGenericRedisSerializer() throws Exception {
        assertFalse(NotesServiceImpl.class.getMethod("getAllNotes")
                .isAnnotationPresent(Cacheable.class));
        assertFalse(NotesServiceImpl.class.getMethod("getAllNotes", Pageable.class)
                .isAnnotationPresent(Cacheable.class));
    }

    @Test
    void noteDetailIsCachedAndDeleteEvictsTheSameCacheEntry() {
        User user = new User();
        user.setId(1L);
        Note note = new Note();
        note.setId(44L);
        note.setUser(user);
        NoteDto dto = NoteDto.builder().id(44L).title("Cached note").build();

        when(securityUtils.getUserId()).thenReturn(1L);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(noteRepository.findById(44L))
                .thenReturn(Optional.of(note), Optional.of(note), Optional.empty());
        when(mapper.toDto(note)).thenReturn(dto);

        assertSame(dto, notesService.getNoteById(44L));
        assertSame(dto, notesService.getNoteById(44L));
        verify(noteRepository, times(1)).findById(44L);

        notesService.deleteNote(44L);

        assertThrows(NoteNotFoundException.class, () -> notesService.getNoteById(44L));
        verify(noteRepository, times(3)).findById(44L);
        verify(noteRepository).delete(note);
    }

    @Autowired
    private NoteMapper mapper;

    @Configuration
    @EnableCaching
    static class Config {
        @Bean
        CacheManager cacheManager() {
            return new ConcurrentMapCacheManager(
                    "noteDtosV2", "notes", "userNotes", "userFoldersWithNotes");
        }

        @Bean
        SecurityUtils securityUtils() {
            return mock(SecurityUtils.class);
        }

        @Bean
        NoteRepository noteRepository() {
            return mock(NoteRepository.class);
        }

        @Bean
        UserRepository userRepository() {
            return mock(UserRepository.class);
        }

        @Bean
        NoteMapper noteMapper() {
            return mock(NoteMapper.class);
        }

        @Bean
        FolderRepository folderRepository() {
            return mock(FolderRepository.class);
        }

        @Bean
        TagRepository tagRepository() {
            return mock(TagRepository.class);
        }

        @Bean
        AIService aiService() {
            return mock(AIService.class);
        }

        @Bean
        ImageManagerService imageManagerService() {
            return mock(ImageManagerService.class);
        }

        @Bean
        NotesService notesService(
                FolderRepository folderRepository,
                NoteRepository noteRepository,
                NoteMapper noteMapper,
                TagRepository tagRepository,
                AIService aiService,
                ImageManagerService imageManagerService,
                UserRepository userRepository,
                SecurityUtils securityUtils) {
            return new NotesServiceImpl(folderRepository, noteRepository, noteMapper,
                    tagRepository, aiService, imageManagerService, userRepository, securityUtils);
        }
    }
}


