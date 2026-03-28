package com.medtrack.service;

import com.medtrack.dto.MedicineRequest;
import com.medtrack.dto.MedicineResponse;
import com.medtrack.entity.Medicine;
import com.medtrack.entity.User;
import com.medtrack.repository.MedicineRepository;
import com.medtrack.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MedicineService {
    
    private final MedicineRepository medicineRepository;
    private final UserRepository userRepository;
    
    @Transactional
    public MedicineResponse addMedicine(Long userId, MedicineRequest request) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new RuntimeException("User not found"));
        
        Medicine medicine = new Medicine();
        medicine.setUser(user);
        medicine.setName(request.getName());
        medicine.setDosage(request.getDosage());
        medicine.setDosageUnit(request.getDosageUnit());
        medicine.setFrequency(request.getFrequency());
        medicine.setStartDate(request.getStartDate());
        medicine.setEndDate(request.getEndDate());
        medicine.setReminderTimes(request.getReminderTimes());
        medicine.setSafeDosageMin(request.getSafeDosageMin());
        medicine.setSafeDosageMax(request.getSafeDosageMax());
        medicine.setSideEffects(request.getSideEffects());
        
        // Validate dosage and set high-risk flag
        validateDosage(medicine);
        
        medicine = medicineRepository.save(medicine);
        
        return convertToResponse(medicine);
    }
    
    @Transactional
    public MedicineResponse updateMedicine(Long userId, Long medicineId, MedicineRequest request) {
        Medicine medicine = medicineRepository.findById(medicineId)
            .orElseThrow(() -> new RuntimeException("Medicine not found"));
        
        if (!medicine.getUser().getUserId().equals(userId)) {
            throw new RuntimeException("Unauthorized access to medicine");
        }
        
        medicine.setName(request.getName());
        medicine.setDosage(request.getDosage());
        medicine.setDosageUnit(request.getDosageUnit());
        medicine.setFrequency(request.getFrequency());
        medicine.setStartDate(request.getStartDate());
        medicine.setEndDate(request.getEndDate());
        medicine.setReminderTimes(request.getReminderTimes());
        medicine.setSafeDosageMin(request.getSafeDosageMin());
        medicine.setSafeDosageMax(request.getSafeDosageMax());
        medicine.setSideEffects(request.getSideEffects());
        
        // Validate dosage and set high-risk flag
        validateDosage(medicine);
        
        medicine = medicineRepository.save(medicine);
        
        return convertToResponse(medicine);
    }
    
    @Transactional
    public void deleteMedicine(Long userId, Long medicineId) {
        Medicine medicine = medicineRepository.findById(medicineId)
            .orElseThrow(() -> new RuntimeException("Medicine not found"));
        
        if (!medicine.getUser().getUserId().equals(userId)) {
            throw new RuntimeException("Unauthorized access to medicine");
        }
        
        medicineRepository.delete(medicine);
    }
    
    public List<MedicineResponse> getUserMedicines(Long userId) {
        List<Medicine> medicines = medicineRepository.findByUserUserId(userId);
        return medicines.stream()
            .map(this::convertToResponse)
            .collect(Collectors.toList());
    }
    
    public List<MedicineResponse> getActiveMedicines(Long userId) {
        List<Medicine> medicines = medicineRepository.findActiveMedicinesByUserId(userId, LocalDate.now());
        return medicines.stream()
            .map(this::convertToResponse)
            .collect(Collectors.toList());
    }
    
    public List<MedicineResponse> getHighRiskMedicines(Long userId) {
        List<Medicine> medicines = medicineRepository.findHighRiskMedicinesByUserId(userId);
        return medicines.stream()
            .map(this::convertToResponse)
            .collect(Collectors.toList());
    }
    
    public MedicineResponse getMedicineById(Long userId, Long medicineId) {
        Medicine medicine = medicineRepository.findById(medicineId)
            .orElseThrow(() -> new RuntimeException("Medicine not found"));
        
        if (!medicine.getUser().getUserId().equals(userId)) {
            throw new RuntimeException("Unauthorized access to medicine");
        }
        
        return convertToResponse(medicine);
    }
    
    private void validateDosage(Medicine medicine) {
        String warningMessage = "";
        boolean isHighRisk = false;
        boolean requiresConfirmation = false;
        
        if (medicine.getSafeDosageMin() != null && medicine.getSafeDosageMax() != null) {
            if (medicine.getDosage() < medicine.getSafeDosageMin()) {
                warningMessage = String.format(
                    "WARNING: Dosage (%.2f %s) is below the recommended minimum (%.2f %s). Please consult your doctor.",
                    medicine.getDosage(), medicine.getDosageUnit(),
                    medicine.getSafeDosageMin(), medicine.getDosageUnit()
                );
                isHighRisk = true;
                requiresConfirmation = true;
            } else if (medicine.getDosage() > medicine.getSafeDosageMax()) {
                warningMessage = String.format(
                    "DANGER: Dosage (%.2f %s) exceeds the safe maximum (%.2f %s). This is HIGH RISK. Please consult your doctor immediately!",
                    medicine.getDosage(), medicine.getDosageUnit(),
                    medicine.getSafeDosageMax(), medicine.getDosageUnit()
                );
                isHighRisk = true;
                requiresConfirmation = true;
            } else {
                warningMessage = String.format(
                    "Safe dosage range: %.2f - %.2f %s. Your dosage (%.2f %s) is within safe limits.",
                    medicine.getSafeDosageMin(), medicine.getSafeDosageMax(), medicine.getDosageUnit(),
                    medicine.getDosage(), medicine.getDosageUnit()
                );
            }
        }
        
        medicine.setIsHighRisk(isHighRisk);
        medicine.setRequiresConfirmation(requiresConfirmation);
    }
    
    private MedicineResponse convertToResponse(Medicine medicine) {
        MedicineResponse response = new MedicineResponse();
        response.setMedicineId(medicine.getMedicineId());
        response.setName(medicine.getName());
        response.setDosage(medicine.getDosage());
        response.setDosageUnit(medicine.getDosageUnit());
        response.setFrequency(medicine.getFrequency());
        response.setStartDate(medicine.getStartDate());
        response.setEndDate(medicine.getEndDate());
        response.setReminderTimes(medicine.getReminderTimes());
        response.setSafeDosageMin(medicine.getSafeDosageMin());
        response.setSafeDosageMax(medicine.getSafeDosageMax());
        response.setSideEffects(medicine.getSideEffects());
        response.setIsHighRisk(medicine.getIsHighRisk());
        response.setRequiresConfirmation(medicine.getRequiresConfirmation());
        
        // Generate warning message
        if (medicine.getSafeDosageMin() != null && medicine.getSafeDosageMax() != null) {
            if (medicine.getDosage() < medicine.getSafeDosageMin()) {
                response.setWarningMessage(String.format(
                    "WARNING: Dosage (%.2f %s) is below the recommended minimum (%.2f %s). Please consult your doctor.",
                    medicine.getDosage(), medicine.getDosageUnit(),
                    medicine.getSafeDosageMin(), medicine.getDosageUnit()
                ));
            } else if (medicine.getDosage() > medicine.getSafeDosageMax()) {
                response.setWarningMessage(String.format(
                    "DANGER: Dosage (%.2f %s) exceeds the safe maximum (%.2f %s). This is HIGH RISK. Please consult your doctor immediately!",
                    medicine.getDosage(), medicine.getDosageUnit(),
                    medicine.getSafeDosageMax(), medicine.getDosageUnit()
                ));
            } else {
                response.setWarningMessage(String.format(
                    "Safe dosage range: %.2f - %.2f %s. Your dosage (%.2f %s) is within safe limits.",
                    medicine.getSafeDosageMin(), medicine.getSafeDosageMax(), medicine.getDosageUnit(),
                    medicine.getDosage(), medicine.getDosageUnit()
                ));
            }
        }
        
        return response;
    }
}
