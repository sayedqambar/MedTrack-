package com.medtrack.service;

import com.medtrack.dto.ForgotPasswordRequest;
import com.medtrack.dto.ResetPasswordRequest;
import com.medtrack.entity.PasswordResetToken;
import com.medtrack.entity.User;
import com.medtrack.exception.ExpiredResetTokenException;
import com.medtrack.repository.PasswordResetTokenRepository;
import com.medtrack.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PasswordResetServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordResetTokenRepository tokenRepository;

    @Mock
    private JavaMailSender mailSender;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private PasswordResetService passwordResetService;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(passwordResetService, "frontendUrl", "http://localhost:8080");
        ReflectionTestUtils.setField(passwordResetService, "tokenExpiryMinutes", 20L);
        ReflectionTestUtils.setField(passwordResetService, "rateWindowMinutes", 15L);
        ReflectionTestUtils.setField(passwordResetService, "maxResetRequests", 3);
        ReflectionTestUtils.setField(passwordResetService, "exposeLinkInResponse", false);
        ReflectionTestUtils.setField(passwordResetService, "mailFrom", "test@example.com");
    }

    @Test
    void requestPasswordReset_createsTokenForExistingUser() {
        User user = new User();
        user.setUserId(10L);
        user.setEmail("user@example.com");

        ForgotPasswordRequest request = new ForgotPasswordRequest();
        request.setEmail("user@example.com");

        when(userRepository.findByEmail("user@example.com")).thenReturn(Optional.of(user));

        passwordResetService.requestPasswordReset(request, "user@example.com:127.0.0.1");

        verify(tokenRepository).deleteByUserUserId(10L);
        verify(tokenRepository).save(any(PasswordResetToken.class));
        verify(mailSender).send(any(org.springframework.mail.SimpleMailMessage.class));
    }

    @Test
    void validateTokenOrThrow_throwsWhenExpired() {
        PasswordResetToken token = new PasswordResetToken();
        token.setToken("abc123");
        token.setUsed(false);
        token.setExpiresAt(LocalDateTime.now().minusMinutes(1));

        when(tokenRepository.findByToken("abc123")).thenReturn(Optional.of(token));

        assertThrows(ExpiredResetTokenException.class, () -> passwordResetService.validateTokenOrThrow("abc123"));
    }

    @Test
    void resetPassword_updatesPasswordAndMarksTokenUsed() {
        User user = new User();
        user.setUserId(99L);
        user.setPassword("old");

        PasswordResetToken token = new PasswordResetToken();
        token.setToken("valid-token");
        token.setUser(user);
        token.setUsed(false);
        token.setExpiresAt(LocalDateTime.now().plusMinutes(5));

        ResetPasswordRequest request = new ResetPasswordRequest();
        request.setToken("valid-token");
        request.setNewPassword("NewPassword1");

        when(tokenRepository.findByToken("valid-token")).thenReturn(Optional.of(token));
        when(passwordEncoder.encode("NewPassword1")).thenReturn("encoded-pass");

        passwordResetService.resetPassword(request);

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        verify(tokenRepository).save(any(PasswordResetToken.class));
    }
}
