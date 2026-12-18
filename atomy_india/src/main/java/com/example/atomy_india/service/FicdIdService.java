package com.example.atomy_india.service;

import com.example.atomy_india.model.DistributorUser;
import com.example.atomy_india.repository.DistributorRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Generates and backfills sequential FICD IDs (FICD10001, FICD10002, ...)
 * for all primary and substitute distributors.
 */
@Service
public class FicdIdService implements ApplicationRunner {

    private final DistributorRepository distributorRepository;

    public FicdIdService(DistributorRepository distributorRepository) {
        this.distributorRepository = distributorRepository;
    }

    @Override
    public void run(ApplicationArguments args) {
        ensureAllAssigned();
    }

    public synchronized void ensureAllAssigned() {
        List<DistributorUser> all = distributorRepository.findAll();
        int maxNum = 10000;
        List<DistributorUser> missing = new ArrayList<>();

        for (DistributorUser d : all) {
            String code = d.getFicdId();
            if (code != null && code.toUpperCase().startsWith("FICD")) {
                try {
                    int n = Integer.parseInt(code.substring(4).trim());
                    if (n > maxNum) maxNum = n;
                } catch (NumberFormatException ignored) {
                    missing.add(d);
                }
            } else {
                missing.add(d);
            }
        }

        if (missing.isEmpty()) return;

        missing.sort(Comparator
                .comparing((DistributorUser d) -> !"DIST-635002".equalsIgnoreCase(d.getDistributorId()))
                .thenComparing(d -> d.getCreatedAt() != null ? d.getCreatedAt() : LocalDateTime.MAX)
                .thenComparing(d -> d.getDistributorId() != null ? d.getDistributorId() : ""));

        for (DistributorUser d : missing) {
            maxNum += 1;
            d.setFicdId("FICD" + maxNum);
        }
        distributorRepository.saveAll(missing);
    }

    public synchronized String ensureForUser(DistributorUser user) {
        if (user == null) return null;
        if (user.getFicdId() != null && !user.getFicdId().isBlank()) {
            return user.getFicdId();
        }
        ensureAllAssigned();
        if (user.getFicdId() != null && !user.getFicdId().isBlank()) {
            return user.getFicdId();
        }
        int nextNum = getNextNumber();
        String code = "FICD" + nextNum;
        user.setFicdId(code);
        distributorRepository.save(user);
        return code;
    }

    public synchronized String generateNextCode() {
        return "FICD" + getNextNumber();
    }

    private int getNextNumber() {
        int maxNum = 10000;
        for (DistributorUser d : distributorRepository.findAll()) {
            String code = d.getFicdId();
            if (code != null && code.toUpperCase().startsWith("FICD")) {
                try {
                    int n = Integer.parseInt(code.substring(4).trim());
                    if (n > maxNum) maxNum = n;
                } catch (NumberFormatException ignored) {}
            }
        }
        return maxNum + 1;
    }
}
