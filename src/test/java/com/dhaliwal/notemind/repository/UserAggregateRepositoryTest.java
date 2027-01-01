package com.dhaliwal.notemind.repository;

import com.dhaliwal.notemind.entity.FlashCard;
import com.dhaliwal.notemind.entity.Note;
import com.dhaliwal.notemind.entity.Quiz;
import com.dhaliwal.notemind.entity.User;
import com.dhaliwal.notemind.security.refresh.RefreshTokenRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class UserAggregateRepositoryTest {

    @Autowired
    private FlashCardRepository flashCardRepository;

    @Autowired
    private QuizRepository quizRepository;

    @Autowired
    private NoteRepository noteRepository;

    @Autowired
    private FolderRepository folderRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @BeforeEach
    void cleanDatabase() {
        refreshTokenRepository.deleteAll();
        flashCardRepository.deleteAll();
        quizRepository.deleteAll();
        noteRepository.deleteAll();
        folderRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void countByUserIdShouldScopeFlashCardsAndQuizzesToTheirOwners() {
        User firstUser = saveUser("aggregate-first");
        User secondUser = saveUser("aggregate-second");
        Note firstNote = saveNote(firstUser, "First note");
        Note secondNote = saveNote(secondUser, "Second note");

        saveFlashCard(firstNote, "Q1");
        saveFlashCard(firstNote, "Q2");
        saveFlashCard(secondNote, "Q3");
        saveQuiz(firstUser, firstNote);
        saveQuiz(firstUser, firstNote);
        saveQuiz(secondUser, secondNote);

        assertThat(flashCardRepository.countByUserId(firstUser.getId())).isEqualTo(2);
        assertThat(flashCardRepository.countByUserId(secondUser.getId())).isEqualTo(1);
        assertThat(flashCardRepository.countByUserId(999999L)).isZero();
        assertThat(quizRepository.countByUserId(firstUser.getId())).isEqualTo(2);
        assertThat(quizRepository.countByUserId(secondUser.getId())).isEqualTo(1);
        assertThat(quizRepository.countByUserId(999999L)).isZero();
    }

    private User saveUser(String username) {
        User user = new User();
        user.setUsername(username);
        user.setPassword("test-password");
        return userRepository.save(user);
    }

    private Note saveNote(User user, String title) {
        Note note = new Note();
        note.setTitle(title);
        note.setContent("Content");
        note.setUser(user);
        return noteRepository.save(note);
    }

    private void saveFlashCard(Note note, String question) {
        FlashCard flashCard = new FlashCard();
        flashCard.setQuestion(question);
        flashCard.setAnswer("Answer");
        flashCard.setNote(note);
        flashCardRepository.save(flashCard);
    }

    private void saveQuiz(User user, Note note) {
        Quiz quiz = new Quiz();
        quiz.setUser(user);
        quiz.setNote(note);
        quiz.setQuestionCount(5);
        quizRepository.save(quiz);
    }
}

