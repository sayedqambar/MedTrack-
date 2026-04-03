package com.medtrack.controller;

import com.medtrack.dto.MedicineTakenHistoryResponse;
import com.medtrack.service.MedicineTakenService;
import com.medtrack.service.UserService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/medicines")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class MedicineTakenController {

    private final MedicineTakenService medicineTakenService;
    private final UserService userService;

    @PostMapping("/taken")
    public ResponseEntity<?> markTaken(
        @RequestBody @Valid MarkTakenRequest request,
        Authentication authentication
    ) {
        Long userId = userService.getUserByUsername(authentication.getName()).getUserId();
        medicineTakenService.markTaken(userId, request.getMedicineId(), request.getSlotKey());
        return ResponseEntity.ok().build();
    }

    @GetMapping("/taken-history")
    public ResponseEntity<List<MedicineTakenHistoryResponse>> takenHistory(
        @RequestParam(defaultValue = "50") int limit,
        Authentication authentication
    ) {
        Long userId = userService.getUserByUsername(authentication.getName()).getUserId();
        return ResponseEntity.ok(medicineTakenService.getHistory(userId, limit));
    }

    public static class MarkTakenRequest {
        @NotNull
        private Long medicineId;

        @NotBlank
        private String slotKey;

        public Long getMedicineId() {
            return medicineId;
        }

        public void setMedicineId(Long medicineId) {
            this.medicineId = medicineId;
        }

        public String getSlotKey() {
            return slotKey;
        }

        public void setSlotKey(String slotKey) {
            this.slotKey = slotKey;
        }
    }
}

