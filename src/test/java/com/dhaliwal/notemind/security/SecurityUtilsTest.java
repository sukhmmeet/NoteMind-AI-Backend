package com.dhaliwal.notemind.security;

import com.dhaliwal.notemind.entity.User;
import com.dhaliwal.notemind.security.util.SecurityUtils;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class SecurityUtilsTest {

    private final SecurityUtils securityUtils = new SecurityUtils();

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void getUserIdReturnsAuthenticatedUsersId() {
        User user = new User();
        user.setId(19L);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));

        assertEquals(19L, securityUtils.getUserId());
    }

    @Test
    void getUserIdThrowsWhenThereIsNoAuthentication() {
        SecurityContextHolder.clearContext();

        assertThrows(IllegalStateException.class, securityUtils::getUserId);
    }

    @Test
    void getUserIdThrowsWhenPrincipalIsNotAnApplicationUser() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("anonymous", null));

        assertThrows(IllegalStateException.class, securityUtils::getUserId);
    }
}

