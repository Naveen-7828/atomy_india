package com.example.atomy_india.service;

import com.example.atomy_india.model.CustomerNotification;
import com.example.atomy_india.model.Membership;
import com.example.atomy_india.model.PromotionSetting;
import com.example.atomy_india.repository.CustomerNotificationRepository;
import com.example.atomy_india.repository.CustomerUserRepository;
import com.example.atomy_india.repository.MembershipRepository;
import com.example.atomy_india.repository.PromotionSettingRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class MembershipService {

    public static final int EXPIRING_SOON_DAYS = 7;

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

    private final ConcurrentHashMap<String, Object> emailLocks = new ConcurrentHashMap<>();

    private Object getLockForEmail(String email) {
        return emailLocks.computeIfAbsent(email.trim().toLowerCase(), k -> new Object());
    }

    public Map<String, Object> loadMembershipSettings() {
        Map<String, Object> defaults = new HashMap<>();
        defaults.put("monthlyFee", 299);
        defaults.put("annualFee", 2499);
        try {
            Optional<PromotionSetting> opt = promotionSettingRepository.findById("membership_settings");
            if (opt.isPresent() && opt.get().getJsonContent() != null) {
                String json = opt.get().getJsonContent();
                Matcher m1 = Pattern.compile("\"monthlyFee\"\\s*:\\s*(\\d+(?:\\.\\d+)?)").matcher(json);
                if (m1.find()) defaults.put("monthlyFee", new BigDecimal(m1.group(1)));
                Matcher m2 = Pattern.compile("\"annualFee\"\\s*:\\s*(\\d+(?:\\.\\d+)?)").matcher(json);
                if (m2.find()) defaults.put("annualFee", new BigDecimal(m2.group(1)));
            }
        } catch (Exception ignored) {}
        return defaults;
    }

    private BigDecimal toBigDecimal(Object val, BigDecimal fallback) {
        if (val == null) return fallback;
        try {
            return new BigDecimal(val.toString());
        } catch (Exception e) {
            return fallback;
        }
    }

    public boolean isMembershipCurrentlyActive(Membership m) {
        if (m == null) return false;
        if (!"ACTIVE".equalsIgnoreCase(m.getStatus())) return false;
        LocalDateTime exp = m.getExpiryDate();
        if (exp == null) return true;
        if (exp.toLocalTime().equals(LocalTime.MIN)) {
            exp = exp.toLocalDate().atTime(23, 59, 59);
        }
        return !exp.isBefore(LocalDateTime.now());
    }

    public long getRemainingDays(Membership m) {
        if (m == null || m.getExpiryDate() == null) return 0;
        LocalDate today = LocalDate.now();
        LocalDate expDate = m.getExpiryDate().toLocalDate();
        long days = ChronoUnit.DAYS.between(today, expDate);
        return Math.max(0, days);
    }

    /**
     * Consolidates duplicate Membership records for the same customer email,
     * deduplicates purchaseHistory, and ensures AT MOST ONE cycle is marked ACTIVE.
     */
    public Membership consolidateAndNormalize(String email) {
        List<Membership> existingList = membershipRepository.findByCustomerEmailIgnoreCaseOrderByCreatedAtDesc(email);
        if (existingList.isEmpty()) return null;

        Membership primary = existingList.get(0);
        // Prefer an active non-expired record as primary
        for (Membership candidate : existingList) {
            if (isMembershipCurrentlyActive(candidate)) {
                primary = candidate;
                break;
            }
        }

        List<Map<String, Object>> merged = new ArrayList<>();
        Set<String> seenKeys = new HashSet<>();

        // Collect all history items across duplicate docs
        for (Membership m : existingList) {
            if (m.getPurchaseHistory() != null && !m.getPurchaseHistory().isEmpty()) {
                for (Map<String, Object> h : m.getPurchaseHistory()) {
                    addHistoryUnique(merged, seenKeys, h);
                }
            } else if (m.getStartDate() != null) {
                Map<String, Object> item = new HashMap<>();
                item.put("plan", m.getPlan());
                item.put("amountPaid", m.getAmountPaid());
                item.put("paymentMethod", m.getPaymentMethod());
                item.put("paymentId", m.getPaymentId());
                item.put("startDate", m.getStartDate().toString());
                item.put("expiryDate", m.getExpiryDate() != null ? m.getExpiryDate().toString() : null);
                item.put("status", m.getStatus());
                addHistoryUnique(merged, seenKeys, item);
            }
            if (!m.getId().equals(primary.getId())) {
                if (m.getProcessedTransactionIds() != null) {
                    for (String tx : m.getProcessedTransactionIds()) {
                        if (!primary.getProcessedTransactionIds().contains(tx)) {
                            primary.getProcessedTransactionIds().add(tx);
                        }
                    }
                }
                try {
                    membershipRepository.delete(m);
                } catch (Exception ignored) {}
            }
        }

        // Normalize statuses and sequential cycle numbers
        boolean currentlyActive = isMembershipCurrentlyActive(primary);
        if (!currentlyActive && "ACTIVE".equalsIgnoreCase(primary.getStatus())) {
            primary.setStatus("EXPIRED");
        }

        // If an earlier Annual purchase extended expiryDate > 45 days out, effective active tier is ANNUAL (not MONTHLY)
        if (currentlyActive && "MONTHLY".equalsIgnoreCase(primary.getPlan()) && getRemainingDays(primary) > 45) {
            boolean hasAnnualInHistory = merged.stream()
                    .anyMatch(h -> "ANNUAL".equalsIgnoreCase(String.valueOf(h.get("plan"))));
            if (hasAnnualInHistory) {
                primary.setPlan("ANNUAL");
            }
        }

        normalizeHistoryCycles(merged, currentlyActive, primary.getStatus());
        primary.setPurchaseHistory(merged);
        primary.setTimesPurchased(Math.max(1, merged.size()));
        return membershipRepository.save(primary);
    }

    private void addHistoryUnique(List<Map<String, Object>> target, Set<String> seenKeys, Map<String, Object> raw) {
        if (raw == null) return;
        String pid = raw.get("paymentId") != null ? raw.get("paymentId").toString().trim() : "";
        String sd = raw.get("startDate") != null ? raw.get("startDate").toString().substring(0, Math.min(10, raw.get("startDate").toString().length())) : "";
        String ed = raw.get("expiryDate") != null ? raw.get("expiryDate").toString().substring(0, Math.min(10, raw.get("expiryDate").toString().length())) : "";
        String pl = raw.get("plan") != null ? raw.get("plan").toString().toUpperCase() : "";
        String key = !pid.isEmpty() ? ("PID:" + pid) : ("DATE:" + pl + "|" + sd + "|" + ed);
        if (seenKeys.contains(key)) return;
        seenKeys.add(key);
        target.add(new HashMap<>(raw));
    }

    public void normalizeHistoryCycles(List<Map<String, Object>> history, boolean primaryIsActive, String primaryStatus) {
        if (history == null || history.isEmpty()) return;
        for (int i = 0; i < history.size(); i++) {
            Map<String, Object> item = history.get(i);
            item.put("cycle", i + 1);
            boolean isLatest = (i == history.size() - 1);
            String st = item.get("status") != null ? item.get("status").toString().toUpperCase() : "COMPLETED";

            if (isLatest) {
                if (primaryIsActive) {
                    item.put("status", "ACTIVE");
                } else if ("CANCELLED".equals(primaryStatus)) {
                    item.put("status", "CANCELLED");
                } else {
                    item.put("status", "EXPIRED");
                }
            } else {
                // Earlier cycles can NEVER remain ACTIVE
                if ("ACTIVE".equals(st)) {
                    item.put("status", "COMPLETED");
                } else if (!Arrays.asList("COMPLETED", "UPGRADED", "EXPIRED", "CANCELLED", "FAILED").contains(st)) {
                    item.put("status", "COMPLETED");
                }
            }
        }
    }

    /**
     * Computes exact prorated Monthly -> Yearly upgrade preview.
     */
    public Map<String, Object> calculateUpgradePreview(String rawEmail) {
        Map<String, Object> resp = new LinkedHashMap<>();
        if (rawEmail == null || rawEmail.trim().isEmpty()) {
            resp.put("eligible", false);
            resp.put("reason", "Customer email is required.");
            return resp;
        }
        String email = rawEmail.trim().toLowerCase();
        Membership m = consolidateAndNormalize(email);
        Map<String, Object> settings = loadMembershipSettings();
        BigDecimal monthlyFee = toBigDecimal(settings.get("monthlyFee"), BigDecimal.valueOf(299));
        BigDecimal yearlyPrice = toBigDecimal(settings.get("annualFee"), BigDecimal.valueOf(2499));

        if (m == null || !isMembershipCurrentlyActive(m)) {
            resp.put("eligible", false);
            resp.put("reason", "No active Monthly membership found to upgrade.");
            resp.put("yearlyPlanPrice", yearlyPrice);
            resp.put("finalPayableAmount", yearlyPrice);
            return resp;
        }

        if (!"MONTHLY".equalsIgnoreCase(m.getPlan())) {
            resp.put("eligible", false);
            resp.put("reason", "Your current membership is already an Annual plan.");
            resp.put("currentPlan", m.getPlan());
            resp.put("expiryDate", m.getExpiryDate() != null ? m.getExpiryDate().toString() : null);
            resp.put("remainingDays", getRemainingDays(m));
            return resp;
        }

        long totalDays = 30;
        if (m.getStartDate() != null && m.getExpiryDate() != null) {
            long diff = ChronoUnit.DAYS.between(m.getStartDate().toLocalDate(), m.getExpiryDate().toLocalDate());
            if (diff > 0 && diff <= 35) totalDays = diff;
        }
        long remainingDays = Math.min(totalDays, getRemainingDays(m));
        if (remainingDays <= 0) {
            resp.put("eligible", false);
            resp.put("reason", "Your Monthly membership has expired. Please purchase a new plan.");
            resp.put("yearlyPlanPrice", yearlyPrice);
            resp.put("finalPayableAmount", yearlyPrice);
            return resp;
        }

        BigDecimal existingPaid = (m.getAmountPaid() != null && m.getAmountPaid().compareTo(BigDecimal.ZERO) > 0)
                ? m.getAmountPaid()
                : monthlyFee;

        // Formula: (Existing Monthly Plan Amount / Total Days in Monthly Plan) * Remaining Days
        BigDecimal dailyRate = existingPaid.divide(BigDecimal.valueOf(totalDays), 6, RoundingMode.HALF_UP);
        BigDecimal rawCredit = dailyRate.multiply(BigDecimal.valueOf(remainingDays)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal discountApplied = rawCredit.min(yearlyPrice).max(BigDecimal.ZERO);
        BigDecimal finalPayable = yearlyPrice.subtract(discountApplied).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        resp.put("eligible", true);
        resp.put("membershipId", m.getId());
        resp.put("currentPlan", "MONTHLY");
        resp.put("currentPlanAmount", existingPaid);
        resp.put("startDate", m.getStartDate() != null ? m.getStartDate().toString() : null);
        resp.put("expiryDate", m.getExpiryDate() != null ? m.getExpiryDate().toString() : null);
        resp.put("totalDays", totalDays);
        resp.put("remainingDays", remainingDays);
        resp.put("existingPlanCredit", discountApplied);
        resp.put("yearlyPlanPrice", yearlyPrice);
        resp.put("discountApplied", discountApplied);
        resp.put("finalPayableAmount", finalPayable);
        return resp;
    }

    /**
     * Thread-safe, idempotent membership enrollment, renewal, and Monthly->Yearly upgrade.
     */
    public Map<String, Object> processMembershipTransaction(Map<String, Object> req) {
        String email = req.get("email") != null ? req.get("email").toString().trim().toLowerCase() : "";
        if (email.isEmpty()) {
            throw new IllegalArgumentException("Email is required to join or update membership");
        }

        synchronized (getLockForEmail(email)) {
            String name = req.get("name") != null ? req.get("name").toString().trim() : "Atomy Customer";
            String phone = req.get("phone") != null ? req.get("phone").toString().trim() : "+91 98000 00000";
            String requestedPlan = req.get("plan") != null ? req.get("plan").toString().trim().toUpperCase() : "ANNUAL";
            if (!"MONTHLY".equals(requestedPlan) && !"ANNUAL".equals(requestedPlan)) {
                requestedPlan = "ANNUAL";
            }

            String actionType = req.get("actionType") != null ? req.get("actionType").toString().trim().toUpperCase() : "";
            String paymentStatus = req.get("paymentStatus") != null ? req.get("paymentStatus").toString().trim().toUpperCase() : "PAID";
            String paymentMethod = req.get("paymentMethod") != null ? req.get("paymentMethod").toString() : "RAZORPAY_UPI";
            String paymentId = req.get("paymentId") != null ? req.get("paymentId").toString().trim()
                    : "pay_atomy_" + System.currentTimeMillis();
            String idempotencyKey = req.get("idempotencyKey") != null ? req.get("idempotencyKey").toString().trim() : paymentId;

            Membership existing = consolidateAndNormalize(email);

            // 1. Idempotency protection for duplicate callbacks / double-clicks
            if (existing != null) {
                if (existing.getProcessedTransactionIds().contains(idempotencyKey)
                        || existing.getProcessedTransactionIds().contains(paymentId)) {
                    Map<String, Object> idempResp = new HashMap<>();
                    idempResp.put("membership", existing);
                    idempResp.put("idempotent", true);
                    return idempResp;
                }
            }

            // 2. Payment verification before activating/upgrading
            if (!"PAID".equals(paymentStatus)) {
                Map<String, Object> failResp = new HashMap<>();
                failResp.put("error", "Payment not completed (status: " + paymentStatus + "). Membership was not modified.");
                failResp.put("paymentStatus", paymentStatus);
                failResp.put("membership", existing);
                return failResp;
            }

            Map<String, Object> settings = loadMembershipSettings();
            BigDecimal monthlyFee = toBigDecimal(settings.get("monthlyFee"), BigDecimal.valueOf(299));
            BigDecimal yearlyFee = toBigDecimal(settings.get("annualFee"), BigDecimal.valueOf(2499));
            LocalDateTime now = LocalDateTime.now();

            boolean hasActive = isMembershipCurrentlyActive(existing);

            // 3. Determine operation: NEW, RENEW, or UPGRADE
            if (hasActive) {
                boolean isMonthlyToYearlyUpgrade = "MONTHLY".equalsIgnoreCase(existing.getPlan())
                        && "ANNUAL".equalsIgnoreCase(requestedPlan);

                if (isMonthlyToYearlyUpgrade || "UPGRADE".equals(actionType)) {
                    if (!"MONTHLY".equalsIgnoreCase(existing.getPlan())) {
                        throw new IllegalStateException("Only an active Monthly membership can be upgraded to Yearly.");
                    }
                    Map<String, Object> preview = calculateUpgradePreview(email);
                    if (!Boolean.TRUE.equals(preview.get("eligible"))) {
                        throw new IllegalStateException(String.valueOf(preview.getOrDefault("reason", "Not eligible for upgrade.")));
                    }

                    BigDecimal credit = (BigDecimal) preview.get("discountApplied");
                    BigDecimal finalAmount = (BigDecimal) preview.get("finalPayableAmount");

                    // Mark existing active cycle(s) as UPGRADED
                    for (Map<String, Object> h : existing.getPurchaseHistory()) {
                        if ("ACTIVE".equalsIgnoreCase(String.valueOf(h.get("status")))) {
                            h.put("status", "UPGRADED");
                            h.put("upgradedAt", now.toString());
                            h.put("upgradedToTransactionId", paymentId);
                        }
                    }

                    LocalDateTime newExpiry = now.plusYears(1);
                    existing.setPlan("ANNUAL");
                    existing.setCustomerName(name);
                    existing.setCustomerPhone(phone);
                    existing.setAmountPaid(finalAmount);
                    existing.setCreditApplied(credit);
                    existing.setUpgradedFromPlan("MONTHLY");
                    existing.setPaymentMethod(paymentMethod);
                    existing.setPaymentId(paymentId);
                    existing.setPaymentStatus("PAID");
                    existing.setStatus("ACTIVE");
                    existing.setStartDate(now);
                    existing.setExpiryDate(newExpiry);
                    existing.setExpiredEmailSent(false);
                    existing.setUpdatedAt(now);

                    Map<String, Object> upgradedItem = new HashMap<>();
                    upgradedItem.put("cycle", existing.getPurchaseHistory().size() + 1);
                    upgradedItem.put("plan", "ANNUAL");
                    upgradedItem.put("actionType", "UPGRADE");
                    upgradedItem.put("originalPrice", yearlyFee);
                    upgradedItem.put("creditApplied", credit);
                    upgradedItem.put("amountPaid", finalAmount);
                    upgradedItem.put("paymentMethod", paymentMethod);
                    upgradedItem.put("paymentId", paymentId);
                    upgradedItem.put("startDate", now.toString());
                    upgradedItem.put("expiryDate", newExpiry.toString());
                    upgradedItem.put("status", "ACTIVE");
                    existing.getPurchaseHistory().add(upgradedItem);
                } else {
                    // Same-plan purchase/renewal while active
                    long remDays = getRemainingDays(existing);
                    if (remDays > EXPIRING_SOON_DAYS && !"FORCE_RENEW".equals(actionType)) {
                        throw new IllegalStateException(
                                "You already have an active " + existing.getPlan() + " membership valid until "
                                        + existing.getExpiryDate().toLocalDate() + " (" + remDays + " days remaining)."
                        );
                    }

                    // Close to expiry renewal: mark previous cycle COMPLETED and extend from expiryDate
                    for (Map<String, Object> h : existing.getPurchaseHistory()) {
                        if ("ACTIVE".equalsIgnoreCase(String.valueOf(h.get("status")))) {
                            h.put("status", "COMPLETED");
                        }
                    }

                    BigDecimal renewalAmount = "MONTHLY".equals(requestedPlan) ? monthlyFee : yearlyFee;
                    LocalDateTime baseDate = existing.getExpiryDate() != null && existing.getExpiryDate().isAfter(now)
                            ? existing.getExpiryDate()
                            : now;
                    LocalDateTime newExpiry = "MONTHLY".equals(requestedPlan) ? baseDate.plusMonths(1) : baseDate.plusYears(1);

                    existing.setPlan(requestedPlan);
                    existing.setCustomerName(name);
                    existing.setCustomerPhone(phone);
                    existing.setAmountPaid(renewalAmount);
                    existing.setPaymentMethod(paymentMethod);
                    existing.setPaymentId(paymentId);
                    existing.setPaymentStatus("PAID");
                    existing.setStatus("ACTIVE");
                    existing.setExpiryDate(newExpiry);
                    existing.setExpiredEmailSent(false);
                    existing.setUpdatedAt(now);

                    Map<String, Object> renewItem = new HashMap<>();
                    renewItem.put("cycle", existing.getPurchaseHistory().size() + 1);
                    renewItem.put("plan", requestedPlan);
                    renewItem.put("actionType", "RENEW");
                    renewItem.put("amountPaid", renewalAmount);
                    renewItem.put("paymentMethod", paymentMethod);
                    renewItem.put("paymentId", paymentId);
                    renewItem.put("startDate", baseDate.toString());
                    renewItem.put("expiryDate", newExpiry.toString());
                    renewItem.put("status", "ACTIVE");
                    existing.getPurchaseHistory().add(renewItem);
                }
            } else if (existing != null) {
                // Expired or Cancelled member re-purchasing a plan
                for (Map<String, Object> h : existing.getPurchaseHistory()) {
                    if ("ACTIVE".equalsIgnoreCase(String.valueOf(h.get("status")))) {
                        h.put("status", "EXPIRED");
                    }
                }

                BigDecimal planAmount = "MONTHLY".equals(requestedPlan) ? monthlyFee : yearlyFee;
                LocalDateTime newExpiry = "MONTHLY".equals(requestedPlan) ? now.plusMonths(1) : now.plusYears(1);

                existing.setPlan(requestedPlan);
                existing.setCustomerName(name);
                existing.setCustomerPhone(phone);
                existing.setAmountPaid(planAmount);
                existing.setPaymentMethod(paymentMethod);
                existing.setPaymentId(paymentId);
                existing.setPaymentStatus("PAID");
                existing.setStatus("ACTIVE");
                existing.setStartDate(now);
                existing.setExpiryDate(newExpiry);
                existing.setExpiredEmailSent(false);
                existing.setUpdatedAt(now);

                Map<String, Object> newCycle = new HashMap<>();
                newCycle.put("cycle", existing.getPurchaseHistory().size() + 1);
                newCycle.put("plan", requestedPlan);
                newCycle.put("actionType", "REACTIVATE");
                newCycle.put("amountPaid", planAmount);
                newCycle.put("paymentMethod", paymentMethod);
                newCycle.put("paymentId", paymentId);
                newCycle.put("startDate", now.toString());
                newCycle.put("expiryDate", newExpiry.toString());
                newCycle.put("status", "ACTIVE");
                existing.getPurchaseHistory().add(newCycle);
            } else {
                // Brand new membership
                BigDecimal planAmount = "MONTHLY".equals(requestedPlan) ? monthlyFee : yearlyFee;
                String memberId = "ATM-MEM-" + (100 + new Random().nextInt(900));
                existing = new Membership(memberId, name, email, phone, requestedPlan, planAmount, paymentMethod, paymentId);
                existing.setTimesPurchased(1);

                Map<String, Object> firstItem = new HashMap<>();
                firstItem.put("cycle", 1);
                firstItem.put("plan", requestedPlan);
                firstItem.put("actionType", "NEW");
                firstItem.put("amountPaid", planAmount);
                firstItem.put("paymentMethod", paymentMethod);
                firstItem.put("paymentId", paymentId);
                firstItem.put("startDate", existing.getStartDate().toString());
                firstItem.put("expiryDate", existing.getExpiryDate().toString());
                firstItem.put("status", "ACTIVE");
                existing.getPurchaseHistory().add(firstItem);
            }

            existing.getProcessedTransactionIds().add(idempotencyKey);
            if (!existing.getProcessedTransactionIds().contains(paymentId)) {
                existing.getProcessedTransactionIds().add(paymentId);
            }
            existing.setTimesPurchased(Math.max(1, existing.getPurchaseHistory().size()));
            existing.setWelcomeEmailSent(true);

            Membership saved = membershipRepository.save(existing);

            customerUserRepository.findByEmail(email).ifPresent(user -> {
                user.setIsMember(true);
                customerUserRepository.save(user);
            });

            try {
                brevoEmailService.sendMembershipWelcomeEmail(saved);
            } catch (Exception ignored) {}

            try {
                notificationRepository.save(new CustomerNotification(
                        email,
                        "UPGRADED".equalsIgnoreCase(saved.getUpgradedFromPlan()) || "ANNUAL".equalsIgnoreCase(saved.getPlan())
                                ? "🎉 Distributor Membership Activated"
                                : "🎉 Distributor Membership Activated",
                        "Your Atomy Distributor Membership plan (" + saved.getPlan() + ") is now active.",
                        "membership_active",
                        null
                ));
            } catch (Exception ignored) {}

            Map<String, Object> result = new HashMap<>();
            result.put("membership", saved);
            result.put("idempotent", false);
            return result;
        }
    }

    public Membership cancelMembership(String rawEmail) {
        if (rawEmail == null || rawEmail.trim().isEmpty()) return null;
        String email = rawEmail.trim().toLowerCase();
        synchronized (getLockForEmail(email)) {
            Membership m = consolidateAndNormalize(email);
            if (m == null) return null;
            m.setStatus("CANCELLED");
            m.setUpdatedAt(LocalDateTime.now());
            List<Map<String, Object>> hist = m.getPurchaseHistory();
            if (!hist.isEmpty()) {
                Map<String, Object> last = hist.get(hist.size() - 1);
                if ("ACTIVE".equalsIgnoreCase(String.valueOf(last.get("status")))) {
                    last.put("status", "CANCELLED");
                }
            }
            Membership saved = membershipRepository.save(m);
            customerUserRepository.findByEmail(email).ifPresent(user -> {
                user.setIsMember(false);
                customerUserRepository.save(user);
            });
            return saved;
        }
    }
}
