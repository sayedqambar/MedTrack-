package com.medtrack.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/disclaimer")
public class DisclaimerController {

    @GetMapping
    public ResponseEntity<Map<String, Object>> getDisclaimer() {
        return ResponseEntity.ok(Map.of(
            "title", "Medical Disclaimer",
            "intro", "MedTrack is designed to help you remember to take your medicines and provides educational information about safe dosage ranges.",
            "doesNotList", List.of(
                "Prescribe medications",
                "Diagnose medical conditions",
                "Replace professional medical advice",
                "Make medical decisions on your behalf"
            ),
            "consultList", List.of(
                "Before starting any new medication",
                "Before changing your dosage",
                "If you experience any side effects",
                "For any medical concerns or questions"
            ),
            "footer", "Dosage warnings in this app are for educational purposes only and are not a substitute for professional medical judgment. By using MedTrack you agree to these terms."
        ));
    }
}
