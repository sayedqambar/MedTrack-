package com.medtrack.controller;

import com.medtrack.dto.MedicineResponse;
import com.medtrack.entity.User;
import com.medtrack.repository.UserRepository;
import com.medtrack.service.MedicineService;
import com.medtrack.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Caregiver sharing — lets a patient generate a read-only share link.
 * Anyone with the token can view the patient's medicine list (no auth required).
 */
@RestController
@RequestMapping("/api/caregiver")
@RequiredArgsConstructor
public class CaregiverController {

    private final UserRepository userRepository;
    private final UserService userService;
    private final MedicineService medicineService;

    /** Generate (or regenerate) a share token for the logged-in user. */
    @PostMapping("/share-token")
    public ResponseEntity<?> generateShareToken(Authentication authentication) {
        User user = userService.getUserByUsername(authentication.getName());
        String token = UUID.randomUUID().toString().replace("-", "");
        user.setShareToken(token);
        userRepository.save(user);
        return ResponseEntity.ok(Map.of(
            "shareToken", token,
            "shareUrl", "/caregiver.html?token=" + token
        ));
    }

    /** Revoke the share token — disables caregiver access. */
    @DeleteMapping("/share-token")
    public ResponseEntity<?> revokeShareToken(Authentication authentication) {
        User user = userService.getUserByUsername(authentication.getName());
        user.setShareToken(null);
        userRepository.save(user);
        return ResponseEntity.ok(Map.of("message", "Share link revoked."));
    }

    /** Get current share token status for the logged-in user. */
    @GetMapping("/share-token")
    public ResponseEntity<?> getShareToken(Authentication authentication) {
        User user = userService.getUserByUsername(authentication.getName());
        if (user.getShareToken() == null) {
            return ResponseEntity.ok(Map.of("enabled", false));
        }
        return ResponseEntity.ok(Map.of(
            "enabled", true,
            "shareToken", user.getShareToken(),
            "shareUrl", "/caregiver.html?token=" + user.getShareToken()
        ));
    }

    /** Public endpoint — no auth needed. Returns read-only medicine list for the token owner. */
    @GetMapping("/view/{token}")
    public ResponseEntity<?> viewByToken(@PathVariable String token) {
        return userRepository.findByShareToken(token)
            .map(user -> {
                List<MedicineResponse> meds = medicineService.getUserMedicines(user.getUserId());
                return ResponseEntity.ok(Map.of(
                    "patientName", user.getUsername(),
                    "medicines", meds
                ));
            })
            .orElse(ResponseEntity.notFound().build());
    }
}
