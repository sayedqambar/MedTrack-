package com.medtrack.service;

import com.medtrack.dto.AuthResponse;
import com.medtrack.dto.LoginRequest;
import com.medtrack.dto.RegisterRequest;
import com.medtrack.entity.User;
import com.medtrack.repository.UserRepository;
import com.medtrack.util.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Lazy;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Lazy
    private final JwtUtil jwtUtil;

    @Transactional
    public AuthResponse register(RegisterRequest request) {

        if (userRepository.existsByUsername(request.getUsername())) {
            throw new RuntimeException("Username already exists");
        }

        if (userRepository.existsByEmail(request.getEmail())) {
            throw new RuntimeException("Email already exists");
        }

        User user = new User();
        user.setUsername(request.getUsername());
        user.setEmail(request.getEmail());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setAuthProvider(User.AuthProvider.LOCAL);
        user.setAge(request.getAge());
        if (request.getPhoneNumber() != null && !request.getPhoneNumber().isBlank()) {
            user.setPhoneNumber(request.getPhoneNumber().trim());
        }

        user.setRole(resolveSelfServiceRole(request.getRole()));

        user = userRepository.save(user);

        String token = jwtUtil.generateToken(user.getUsername(), user.getRole().name());

        return new AuthResponse(
            token,
            "Bearer",
            user.getUserId(),
            user.getUsername(),
            user.getEmail(),
            user.getRole().name()
        );
    }

    public AuthResponse login(LoginRequest request) {

        User user = userRepository.findByUsername(request.getUsername())
            .orElseThrow(() -> new RuntimeException("Invalid username or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new RuntimeException("Invalid username or password");
        }

        String token = jwtUtil.generateToken(user.getUsername(), user.getRole().name());

        return new AuthResponse(
            token,
            "Bearer",
            user.getUserId(),
            user.getUsername(),
            user.getEmail(),
            user.getRole().name()
        );
    }

    /**
     * Registration may only assign PATIENT or CAREGIVER; ADMIN accounts are created out-of-band (e.g. DBA).
     */
    private static User.UserRole resolveSelfServiceRole(String requested) {
        if (requested == null || requested.isBlank()) {
            return User.UserRole.PATIENT;
        }
        String r = requested.trim().toUpperCase();
        if ("CAREGIVER".equals(r)) {
            return User.UserRole.CAREGIVER;
        }
        return User.UserRole.PATIENT;
    }

    public User getUserByUsername(String username) {
        return userRepository.findByUsername(username)
            .orElseThrow(() -> new RuntimeException("User not found"));
    }

}
