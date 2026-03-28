package com.medtrack.controller;

import com.medtrack.dto.AuthResponse;
import com.medtrack.dto.ForgotPasswordRequest;
import com.medtrack.dto.LoginRequest;
import com.medtrack.dto.MessageResponse;
import com.medtrack.dto.RegisterRequest;
import com.medtrack.dto.ResetPasswordRequest;
import com.medtrack.dto.RequestOtpRequest;
import com.medtrack.dto.TokenValidationResponse;
import com.medtrack.dto.VerifyOtpRequest;
import com.medtrack.service.PasswordResetService;
import com.medtrack.service.UserService;
import com.medtrack.service.EmailOtpService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.beans.factory.annotation.Value;
import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class AuthController {
    
    private final UserService userService;
    private final EmailOtpService emailOtpService;
    private final PasswordResetService passwordResetService;

    @Value("${otp.expose-in-response:false}")
    private boolean exposeOtpInResponse;

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest request) {
        try {
            AuthResponse response = userService.register(request);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse(e.getMessage()));
        }
    }
    
    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request) {
        try {
            AuthResponse response = userService.login(request);
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(new ErrorResponse(e.getMessage()));
        }
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<MessageResponse> forgotPassword(
        @Valid @RequestBody ForgotPasswordRequest request,
        HttpServletRequest httpServletRequest
    ) {
        String rateLimitKey = request.getEmail() + ":" + httpServletRequest.getRemoteAddr();
        String resetLink = passwordResetService.requestPasswordReset(request, rateLimitKey);
        String message = "If an account exists with this email, you will receive a password reset link.";
        if (resetLink != null) {
            message += " Test reset link: " + resetLink;
        }
        return ResponseEntity.ok(new MessageResponse(
            message
        ));
    }

    @GetMapping("/validate-reset-token")
    public ResponseEntity<TokenValidationResponse> validateResetToken(@RequestParam("token") String token) {
        passwordResetService.validateTokenOrThrow(token);
        return ResponseEntity.ok(new TokenValidationResponse(true, "Token is valid"));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<MessageResponse> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        passwordResetService.resetPassword(request);
        return ResponseEntity.ok(new MessageResponse("Password has been reset successfully. You can now log in."));
    }

    // ----------------------------
    // Gmail OTP verification
    // ----------------------------

    @PostMapping("/request-otp")
    public ResponseEntity<?> requestOtp(@Valid @RequestBody RequestOtpRequest request) {
        // endpoint should be non-enumerating: always return generic success message
        try {
            String otp = emailOtpService.requestOtp(request);

            String message = "If an account exists with this email, an OTP code has been sent. Please check your Gmail.";
            if (exposeOtpInResponse && otp != null) {
                message += " For testing, your OTP is: " + otp;
            }
            return ResponseEntity.ok(new OtpActionResponse(message));
        } catch (Exception e) {
            // Still return generic message to keep flow simple
            return ResponseEntity.ok(new OtpActionResponse(
                "If an account exists with this email, an OTP code has been sent. Please check your Gmail."
            ));
        }
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<?> verifyOtp(@Valid @RequestBody VerifyOtpRequest request) {
        try {
            emailOtpService.verifyOtp(request);
            return ResponseEntity.ok(new MessageResponse("OTP verified successfully. Your email is now verified."));
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse(e.getMessage()));
        }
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

    private static class OtpActionResponse {
        private final String message;

        public OtpActionResponse(String message) {
            this.message = message;
        }

        public String getMessage() {
            return message;
        }
    }
}
