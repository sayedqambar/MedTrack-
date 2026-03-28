package com.medtrack.controller;

import com.medtrack.dto.MedicineRequest;
import com.medtrack.dto.MedicineResponse;
import com.medtrack.service.MedicineService;
import com.medtrack.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/medicines")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class MedicineController {
    
    private final MedicineService medicineService;
    private final UserService userService;
    
    @PostMapping
    public ResponseEntity<?> addMedicine(
            @Valid @RequestBody MedicineRequest request,
            Authentication authentication) {
        try {
            Long userId = getUserIdFromAuthentication(authentication);
            MedicineResponse response = medicineService.addMedicine(userId, request);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse(e.getMessage()));
        }
    }
    
    @GetMapping
    public ResponseEntity<List<MedicineResponse>> getAllMedicines(Authentication authentication) {
        Long userId = getUserIdFromAuthentication(authentication);
        List<MedicineResponse> medicines = medicineService.getUserMedicines(userId);
        return ResponseEntity.ok(medicines);
    }
    
    @GetMapping("/active")
    public ResponseEntity<List<MedicineResponse>> getActiveMedicines(Authentication authentication) {
        Long userId = getUserIdFromAuthentication(authentication);
        List<MedicineResponse> medicines = medicineService.getActiveMedicines(userId);
        return ResponseEntity.ok(medicines);
    }
    
    @GetMapping("/high-risk")
    public ResponseEntity<List<MedicineResponse>> getHighRiskMedicines(Authentication authentication) {
        Long userId = getUserIdFromAuthentication(authentication);
        List<MedicineResponse> medicines = medicineService.getHighRiskMedicines(userId);
        return ResponseEntity.ok(medicines);
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<?> getMedicineById(
            @PathVariable Long id,
            Authentication authentication) {
        try {
            Long userId = getUserIdFromAuthentication(authentication);
            MedicineResponse response = medicineService.getMedicineById(userId, id);
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(new ErrorResponse(e.getMessage()));
        }
    }
    
    @PutMapping("/{id}")
    public ResponseEntity<?> updateMedicine(
            @PathVariable Long id,
            @Valid @RequestBody MedicineRequest request,
            Authentication authentication) {
        try {
            Long userId = getUserIdFromAuthentication(authentication);
            MedicineResponse response = medicineService.updateMedicine(userId, id, request);
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse(e.getMessage()));
        }
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteMedicine(
            @PathVariable Long id,
            Authentication authentication) {
        try {
            Long userId = getUserIdFromAuthentication(authentication);
            medicineService.deleteMedicine(userId, id);
            return ResponseEntity.noContent().build();
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(new ErrorResponse(e.getMessage()));
        }
    }
    
    private Long getUserIdFromAuthentication(Authentication authentication) {
        String username = authentication.getName();
        return userService.getUserByUsername(username).getUserId();
    }
    
    private static class ErrorResponse {
        private String message;
        
        public ErrorResponse(String message) {
            this.message = message;
        }
        
        public String getMessage() {
            return message;
        }
    }
}
