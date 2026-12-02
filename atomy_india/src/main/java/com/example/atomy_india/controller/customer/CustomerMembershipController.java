package com.example.atomy_india.controller.customer;

import com.example.atomy_india.model.Membership;
import com.example.atomy_india.repository.CustomerNotificationRepository;
import com.example.atomy_india.repository.CustomerUserRepository;
import com.example.atomy_india.repository.MembershipRepository;
import com.example.atomy_india.repository.PromotionSettingRepository;
import com.example.atomy_india.service.BrevoEmailService;
import com.example.atomy_india.service.MembershipService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping({"/api/membership", "/api/customer/membership"})
@CrossOrigin(origins = "*")
public class CustomerMembershipController {

    @Autowired
    private MembershipRepository membershipRepository;

    @Autowired
    private PromotionSettingRepository promotionSettingRepository;

    @Autowired
    private CustomerUserRepository customerUserRepository;

    @Autowired
    private CustomerNotificationRepository notificationRepository;

    @Autowired
    private BrevoEmailService brevoEmailService;

    @Autowired
    private MembershipService membershipService;

    private static final String DEFAULT_SETTINGS_JSON = "{"
            + "\"className\":\"Atomy Distributor Membership\","
            + "\"code\":\"DISTRIBUTOR_MEMBER\","
            + "\"monthlyFee\":299,"
            + "\"annualFee\":2499,"
            + "\"annualDiscountLabel\":\"Save 30%\","
            + "\"wholesaleDiscountPercent\":18,"
            + "\"pvMultiplier\":1.0,"
            + "\"active\":true,"
            + "\"description\":\"Unlocks wholesale Distributor Price (DP) and earns Personal PV on every purchase.\""
            + "}";

    @PostMapping({"/join", "/upgrade", "/renew"})
    public ResponseEntity<?> joinMembership(@RequestBody Map<String, Object> req) {
        try {
            Map<String, Object> outcome = membershipService.processMembershipTransaction(req);
            if (outcome.containsKey("error")) {
                return ResponseEntity.badRequest().body(outcome);
            }
            return ResponseEntity.ok(outcome.get("membership"));
        } catch (IllegalArgumentException e) {
            Map<String, String> err = new HashMap<>();
            err.put("error", e.getMessage());
            return ResponseEntity.badRequest().body(err);
        } catch (IllegalStateException e) {
            Map<String, String> err = new HashMap<>();
            err.put("error", e.getMessage());
            return ResponseEntity.status(HttpStatus.CONFLICT).body(err);
        } catch (Exception e) {
            Map<String, String> err = new HashMap<>();
            err.put("error", e.getMessage());
            return ResponseEntity.internalServerError().body(err);
        }
    }

    @GetMapping("/upgrade-preview")
    public ResponseEntity<Map<String, Object>> getUpgradePreview(@RequestParam String email) {
        return ResponseEntity.ok(membershipService.calculateUpgradePreview(email));
    }

    @PostMapping("/cancel")
    public ResponseEntity<?> cancelMembership(@RequestBody(required = false) Map<String, Object> body,
                                              @RequestParam(required = false) String email) {
        String targetEmail = email != null ? email : (body != null && body.get("email") != null ? body.get("email").toString() : "");
        if (targetEmail.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email is required"));
        }
        Membership cancelled = membershipService.cancelMembership(targetEmail);
        if (cancelled == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(cancelled);
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getMembershipStatus(@RequestParam String email) {
        Map<String, Object> result = new HashMap<>();
        if (email == null || email.trim().isEmpty()) {
            result.put("isMember", false);
            return ResponseEntity.ok(result);
        }

        String normalizedEmail = email.trim().toLowerCase();
        Membership m = membershipService.consolidateAndNormalize(normalizedEmail);
        if (m == null) {
            result.put("isMember", false);
            return ResponseEntity.ok(result);
        }

        LocalDateTime exp = m.getExpiryDate();
        if (exp != null && exp.toLocalTime().equals(java.time.LocalTime.MIN)) {
            exp = exp.toLocalDate().atTime(23, 59, 59);
        }
        boolean isExpired = exp != null && exp.isBefore(LocalDateTime.now());

        if ("ACTIVE".equalsIgnoreCase(m.getStatus()) && isExpired) {
            m.setStatus("EXPIRED");
            if (!Boolean.TRUE.equals(m.getExpiredEmailSent())) {
                m.setExpiredEmailSent(true);
                try {
                    brevoEmailService.sendMembershipExpiredEmail(m);
                } catch (Exception e) {
                    System.err.println("Failed to send membership expired email: " + e.getMessage());
                }
            }
            membershipService.normalizeHistoryCycles(m.getPurchaseHistory(), false, "EXPIRED");
            membershipRepository.save(m);

            customerUserRepository.findByEmail(normalizedEmail).ifPresent(user -> {
                user.setIsMember(false);
                customerUserRepository.save(user);
            });

            try {
                boolean exists = notificationRepository.findByEmailIgnoreCaseOrderByCreatedAtDesc(normalizedEmail)
                        .stream().anyMatch(n -> "membership_expired".equals(n.getType()));
                if (!exists) {
                    notificationRepository.save(new com.example.atomy_india.model.CustomerNotification(
                            normalizedEmail,
                            "⚠️ Distributor Membership Expired",
                            "Your Atomy Distributor Membership has expired. Reactivate your plan now to unlock wholesale DP rates and PV accumulation.",
                            "membership_expired",
                            null
                    ));
                }
            } catch (Exception ignored) {}
        }

        boolean active = membershipService.isMembershipCurrentlyActive(m);
        long remainingDays = membershipService.getRemainingDays(m);
        boolean eligibleForUpgrade = active && "MONTHLY".equalsIgnoreCase(m.getPlan()) && remainingDays > 0;
        boolean eligibleForRenewal = !active || remainingDays <= MembershipService.EXPIRING_SOON_DAYS;

        result.put("isMember", active);
        result.put("status", m.getStatus());
        result.put("remainingDays", remainingDays);
        result.put("eligibleForUpgrade", eligibleForUpgrade);
        result.put("eligibleForRenewal", eligibleForRenewal);
        result.put("membership", m);
        return ResponseEntity.ok(result);
    }

    @GetMapping(value = "/settings", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<String> getMembershipSettings() {
        return promotionSettingRepository.findById("membership_settings")
                .map(s -> ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body(s.getJsonContent()))
                .orElse(ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body(DEFAULT_SETTINGS_JSON));
    }
}
