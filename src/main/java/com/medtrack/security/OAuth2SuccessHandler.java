package com.medtrack.security;

import com.medtrack.entity.User;
import com.medtrack.repository.UserRepository;
import com.medtrack.util.JwtUtil;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.Optional;
import java.util.UUID;

/**
 * After a successful OAuth2 login (Google / Facebook), this handler:
 * 1. Finds or creates the local User record.
 * 2. Issues a JWT.
 * 3. Redirects the browser to /oauth2/callback?token=JWT&role=ROLE
 *    — the frontend page picks up the token and stores it in localStorage.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class OAuth2SuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    private final UserRepository userRepository;
    private final JwtUtil jwtUtil;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request,
                                        HttpServletResponse response,
                                        Authentication authentication) throws IOException {

        OAuth2User oAuth2User = (OAuth2User) authentication.getPrincipal();

        // Extract email — Google puts it in "email", Facebook in "email" too
        String email = oAuth2User.getAttribute("email");
        String name  = oAuth2User.getAttribute("name");

        if (email == null || email.isBlank()) {
            log.warn("OAuth2 login: no email returned by provider");
            response.sendRedirect("/login.html?error=no_email");
            return;
        }

        // Find or create user
        User user = userRepository.findByEmail(email).orElseGet(() -> {
            User u = new User();
            u.setEmail(email);
            // Derive a unique username from the email local-part
            String base = email.split("@")[0].replaceAll("[^a-zA-Z0-9_]", "");
            String username = base;
            int suffix = 1;
            while (userRepository.existsByUsername(username)) {
                username = base + suffix++;
            }
            u.setUsername(username);
            // Random password — OAuth2 users never use password login
            u.setPassword(UUID.randomUUID().toString());
            u.setAuthProvider(User.AuthProvider.GOOGLE); // covers both for now
            u.setRole(User.UserRole.PATIENT);
            u.setEmailVerified(true);
            log.info("OAuth2: created new user {} ({})", username, email);
            return userRepository.save(u);
        });

        // Mark email verified if not already
        if (!Boolean.TRUE.equals(user.getEmailVerified())) {
            user.setEmailVerified(true);
            userRepository.save(user);
        }

        String token = jwtUtil.generateToken(user.getUsername(), user.getRole().name());
        String role  = user.getRole().name();

        // Redirect to a tiny callback page that stores the token and navigates
        String redirectUrl = "/oauth2/callback.html?token=" + token + "&role=" + role;
        response.sendRedirect(redirectUrl);
    }
}
