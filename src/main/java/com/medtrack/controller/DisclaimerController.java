package com.medtrack.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/disclaimer")
@CrossOrigin(origins = "*")
public class DisclaimerController {
    
    @GetMapping
    public ResponseEntity<Map<String, String>> getDisclaimer() {
        return ResponseEntity.ok(Map.of(
            "disclaimer",
            "⚠️ IMPORTANT MEDICAL DISCLAIMER ⚠️\n\n" +
            "This Medicine Reminder Application is designed to help users remember to take their medications " +
            "and provide educational information about safe dosage ranges.\n\n" +
            "THIS APPLICATION DOES NOT:\n" +
            "• Prescribe medications\n" +
            "• Diagnose medical conditions\n" +
            "• Replace professional medical advice\n" +
            "• Make medical decisions\n\n" +
            "ALWAYS CONSULT WITH A QUALIFIED HEALTHCARE PROFESSIONAL:\n" +
            "• Before starting any new medication\n" +
            "• Before changing your dosage\n" +
            "• If you experience any side effects\n" +
            "• For any medical concerns or questions\n\n" +
            "The dosage validation and warnings provided by this application are for educational purposes only " +
            "and should not be used as a substitute for professional medical judgment.\n\n" +
            "By using this application, you acknowledge that you understand and agree to these terms."
        ));
    }
}
