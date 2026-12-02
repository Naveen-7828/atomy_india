package com.example.atomy_india.service;

import com.example.atomy_india.model.CustomerUser;
import com.example.atomy_india.model.Membership;
import com.example.atomy_india.model.PromotionSetting;
import com.example.atomy_india.repository.CustomerNotificationRepository;
import com.example.atomy_india.repository.CustomerUserRepository;
import com.example.atomy_india.repository.MembershipRepository;
import com.example.atomy_india.repository.PromotionSettingRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MembershipServiceTest {

    @Mock
    private MembershipRepository membershipRepository;

    @Mock
    private PromotionSettingRepository promotionSettingRepository;

    @Mock
    private CustomerUserRepository customerUserRepository;

    @Mock
    private CustomerNotificationRepository notificationRepository;

    @Mock
    private BrevoEmailService brevoEmailService;

    @InjectMocks
    private MembershipService membershipService;

    private final Map<String, Membership> inMemoryStore = new HashMap<>();

    @BeforeEach
    void setup() {
        inMemoryStore.clear();
        PromotionSetting ps = new PromotionSetting("membership_settings", "{\"monthlyFee\":500,\"annualFee\":5000}");
        lenient().when(promotionSettingRepository.findById("membership_settings")).thenReturn(Optional.of(ps));
        lenient().when(customerUserRepository.findByEmail(anyString())).thenReturn(Optional.of(new CustomerUser()));
        lenient().when(membershipRepository.save(any(Membership.class))).thenAnswer(inv -> {
            Membership m = inv.getArgument(0);
            inMemoryStore.put(m.getCustomerEmail().toLowerCase(), m);
            return m;
        });
        lenient().when(membershipRepository.findByCustomerEmailIgnoreCaseOrderByCreatedAtDesc(anyString()))
                .thenAnswer(inv -> {
                    String em = inv.getArgument(0).toString().toLowerCase();
                    Membership m = inMemoryStore.get(em);
                    return m != null ? new ArrayList<>(List.of(m)) : new ArrayList<>();
                });
    }

    @Test
    void testMonthlyPurchaseAndProratedUpgradeAtHalfTerm() {
        // 1. Purchase monthly plan (₹500)
        Map<String, Object> joinReq = Map.of(
                "email", "user@test.com",
                "name", "Test User",
                "plan", "MONTHLY",
                "paymentId", "pay_1"
        );
        Membership m = (Membership) membershipService.processMembershipTransaction(joinReq).get("membership");
        assertEquals("ACTIVE", m.getStatus());
        assertEquals("MONTHLY", m.getPlan());
        assertEquals(1, m.getPurchaseHistory().size());

        // Simulate 15 days elapsed out of 30 days
        LocalDateTime now = LocalDateTime.now();
        m.setStartDate(now.minusDays(15));
        m.setExpiryDate(now.plusDays(15));
        m.setAmountPaid(BigDecimal.valueOf(500));

        // 2. Preview upgrade: (500 / 30) * 15 = 250 -> 5000 - 250 = 4750
        Map<String, Object> preview = membershipService.calculateUpgradePreview("user@test.com");
        assertTrue((Boolean) preview.get("eligible"));
        assertEquals(15L, preview.get("remainingDays"));
        assertEquals(0, BigDecimal.valueOf(250).compareTo((BigDecimal) preview.get("existingPlanCredit")));
        assertEquals(0, BigDecimal.valueOf(4750).compareTo((BigDecimal) preview.get("finalPayableAmount")));

        // 3. Complete upgrade
        Map<String, Object> upgReq = Map.of(
                "email", "user@test.com",
                "name", "Test User",
                "plan", "ANNUAL",
                "actionType", "UPGRADE",
                "paymentId", "pay_2"
        );
        Membership upgraded = (Membership) membershipService.processMembershipTransaction(upgReq).get("membership");
        assertEquals("ANNUAL", upgraded.getPlan());
        assertEquals("ACTIVE", upgraded.getStatus());
        assertEquals(0, BigDecimal.valueOf(4750).compareTo(upgraded.getAmountPaid()));
        assertEquals(2, upgraded.getPurchaseHistory().size());
        assertEquals("UPGRADED", upgraded.getPurchaseHistory().get(0).get("status"));
        assertEquals("ACTIVE", upgraded.getPurchaseHistory().get(1).get("status"));
    }

    @Test
    void testUpgradeWithOneDayRemainingAndAfterExpiry() {
        Membership m = new Membership("ATM-1", "Test", "one@test.com", "9999999999", "MONTHLY", BigDecimal.valueOf(500), "UPI", "pay_a");
        LocalDateTime now = LocalDateTime.now();
        m.setStartDate(now.minusDays(29));
        m.setExpiryDate(now.plusDays(1));
        inMemoryStore.put("one@test.com", m);

        Map<String, Object> preview = membershipService.calculateUpgradePreview("one@test.com");
        assertTrue((Boolean) preview.get("eligible"));
        assertEquals(1L, preview.get("remainingDays"));
        assertTrue(((BigDecimal) preview.get("finalPayableAmount")).compareTo(BigDecimal.ZERO) > 0);

        // Expired monthly cannot be upgraded
        m.setExpiryDate(now.minusDays(1));
        Map<String, Object> expiredPreview = membershipService.calculateUpgradePreview("one@test.com");
        assertFalse((Boolean) expiredPreview.get("eligible"));
    }

    @Test
    void testDuplicateRenewalBlockedAndIdempotentCallbacks() {
        Map<String, Object> req = Map.of(
                "email", "dup@test.com",
                "name", "Dup User",
                "plan", "MONTHLY",
                "paymentId", "pay_dup_1",
                "idempotencyKey", "idemp_1"
        );
        Membership first = (Membership) membershipService.processMembershipTransaction(req).get("membership");
        assertEquals(1, first.getPurchaseHistory().size());

        // Replay same callback -> idempotent, no extra cycle
        Map<String, Object> replay = membershipService.processMembershipTransaction(req);
        assertTrue((Boolean) replay.get("idempotent"));
        assertEquals(1, ((Membership) replay.get("membership")).getPurchaseHistory().size());

        // Try renewing same active plan with > 7 days remaining -> rejected
        Map<String, Object> earlyRenew = Map.of(
                "email", "dup@test.com",
                "name", "Dup User",
                "plan", "MONTHLY",
                "paymentId", "pay_dup_2"
        );
        assertThrows(IllegalStateException.class, () -> membershipService.processMembershipTransaction(earlyRenew));

        // Failed payment does not activate or modify
        Map<String, Object> failedPay = Map.of(
                "email", "fail@test.com",
                "name", "Fail User",
                "plan", "ANNUAL",
                "paymentStatus", "FAILED",
                "paymentId", "pay_fail_1"
        );
        Map<String, Object> failRes = membershipService.processMembershipTransaction(failedPay);
        assertTrue(failRes.containsKey("error"));
        assertNull(inMemoryStore.get("fail@test.com"));
    }
}
