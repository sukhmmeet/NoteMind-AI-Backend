package com.dhaliwal.notemind.repository;

import com.dhaliwal.notemind.entity.RefreshToken;
import com.dhaliwal.notemind.entity.User;
import com.dhaliwal.notemind.security.refresh.RefreshTokenRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class IdentityRepositoryTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private QuizRepository quizRepository;

    @Autowired
    private FlashCardRepository flashCardRepository;

    @Autowired
    private NoteRepository noteRepository;

    @Autowired
    private FolderRepository folderRepository;

    @BeforeEach
    void cleanDatabase() {
        refreshTokenRepository.deleteAll();
        quizRepository.deleteAll();
        flashCardRepository.deleteAll();
        noteRepository.deleteAll();
        folderRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void findByUsernameReturnsUserDetails() {
        saveUser("identity-user");

        assertThat(userRepository.findByUsername("identity-user").orElseThrow().getUsername())
                .isEqualTo("identity-user");
        assertThat(userRepository.findByUsername("missing-user")).isEmpty();
    }

    @Test
    void refreshTokenQueriesDistinguishRevokedTokens() {
        User user = saveUser("refresh-user");
        RefreshToken active = saveRefreshToken(user, "active-token", false);
        saveRefreshToken(user, "revoked-token", true);

        assertThat(refreshTokenRepository.findByToken("active-token").orElseThrow().getId())
                .isEqualTo(active.getId());
        assertThat(refreshTokenRepository.findByTokenAndRevokedFalse("active-token"))
                .isPresent();
        assertThat(refreshTokenRepository.findByTokenAndRevokedFalse("revoked-token"))
                .isEmpty();
        assertThat(refreshTokenRepository.findByToken("missing-token")).isEmpty();
    }

    private User saveUser(String username) {
        User user = new User();
        user.setUsername(username);
        user.setPassword("test-password");
        return userRepository.save(user);
    }

    private RefreshToken saveRefreshToken(User user, String token, boolean revoked) {
        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setUser(user);
        refreshToken.setToken(token);
        refreshToken.setExpiryDate(Instant.now().plusSeconds(3600));
        refreshToken.setRevoked(revoked);
        return refreshTokenRepository.save(refreshToken);
    }
}


