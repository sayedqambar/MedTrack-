package com.medtrack.controller;

import com.medtrack.service.DrugInteractionService;
import com.medtrack.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/medicines/interactions")
@RequiredArgsConstructor
public class DrugInteractionController {

    private final DrugInteractionService drugInteractionService;
    private final UserService userService;

    /**
     * GET /api/medicines/interactions/check?drug=Metformin
     * Returns a list of interaction warnings against the user's existing medicines.
     */
    @GetMapping("/check")
    public ResponseEntity<?> checkInteractions(
            @RequestParam String drug,
            Authentication authentication) {

        if (drug == null || drug.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "drug parameter is required"));
        }

        Long userId = userService.getUserByUsername(authentication.getName()).getUserId();
        List<String> warnings = drugInteractionService.checkInteractions(userId, drug.trim());
        return ResponseEntity.ok(Map.of("drug", drug.trim(), "warnings", warnings));
    }
}
