package com.example.atomy_india.service;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Evaluates Atomy India Dealership Rank and Mastership Bonus tier (1/7 - 7/7)
 * from a distributor's Personal PV and Left/Right binary leg PV totals.
 */
public final class MastershipRankService {

    private MastershipRankService() {}

    private static final class MastershipTier {
        final String stage;
        final String name;
        final long minPersonalPv;
        final boolean strictGreaterPersonal;
        final long minLegPv;

        MastershipTier(String stage, String name, long minPersonalPv, boolean strictGreaterPersonal, long minLegPv) {
            this.stage = stage;
            this.name = name;
            this.minPersonalPv = minPersonalPv;
            this.strictGreaterPersonal = strictGreaterPersonal;
            this.minLegPv = minLegPv;
        }

        boolean qualifies(long personalPv, long minLeg) {
            boolean personalOk = strictGreaterPersonal ? (personalPv > minPersonalPv) : (personalPv >= minPersonalPv);
            return personalOk && minLeg >= minLegPv;
        }
    }

    private static final MastershipTier[] TIERS = {
        new MastershipTier("1/7", "Sales Master", 700_000L, true, 2_500_000L),
        new MastershipTier("2/7", "Diamond Master", 1_500_000L, false, 5_000_000L),
        new MastershipTier("3/7", "Sharon Rose Master", 2_400_000L, false, 10_000_000L),
        new MastershipTier("4/7", "Star Master", 2_400_000L, false, 25_000_000L),
        new MastershipTier("5/7", "Royal Master", 2_400_000L, false, 50_000_000L),
        new MastershipTier("6/7", "Crown Master", 2_400_000L, false, 100_000_000L),
        new MastershipTier("7/7", "Imperial Master", 2_400_000L, false, 200_000_000L),
    };

    public static String resolveDealershipRank(long personalPv) {
        if (personalPv >= 2_400_000L) return "Exclusive Distributor";
        if (personalPv >= 1_500_000L) return "Dealer";
        if (personalPv > 700_000L) return "Special Agent";
        if (personalPv >= 300_000L) return "Agent";
        if (personalPv >= 10_000L) return "Sales Representative";
        return "Member";
    }

    public static Map<String, Object> evaluate(long personalPv, long leftLegPv, long rightLegPv) {
        long minLeg = Math.min(leftLegPv, rightLegPv);
        String dealershipRank = resolveDealershipRank(personalPv);

        int achievedIdx = -1;
        for (int i = TIERS.length - 1; i >= 0; i--) {
            if (TIERS[i].qualifies(personalPv, minLeg)) {
                achievedIdx = i;
                break;
            }
        }

        String mastershipStage = achievedIdx >= 0 ? TIERS[achievedIdx].stage : "0/7";
        String mastershipRank = achievedIdx >= 0 ? TIERS[achievedIdx].name : "Qualifying";

        int nextIdx = Math.min(achievedIdx + 1, TIERS.length - 1);
        MastershipTier nextTier = TIERS[nextIdx];

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("personalPv", personalPv);
        out.put("leftLegPv", leftLegPv);
        out.put("rightLegPv", rightLegPv);
        out.put("totalGroupPv", leftLegPv + rightLegPv);
        out.put("totalSubtreePv", personalPv + leftLegPv + rightLegPv);
        out.put("dealershipRank", dealershipRank);
        out.put("mastershipStage", mastershipStage);
        out.put("mastershipRank", mastershipRank);
        out.put("mastershipQualified", achievedIdx >= 0);
        out.put("nextMastershipStage", nextTier.stage);
        out.put("nextMastershipRank", nextTier.name);
        out.put("nextPersonalPvTarget", nextTier.strictGreaterPersonal ? nextTier.minPersonalPv + 1L : nextTier.minPersonalPv);
        out.put("nextLegPvTarget", nextTier.minLegPv);
        return out;
    }
}
