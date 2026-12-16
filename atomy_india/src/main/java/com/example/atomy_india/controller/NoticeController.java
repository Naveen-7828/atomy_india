package com.example.atomy_india.controller;

import com.example.atomy_india.model.Notice;
import com.example.atomy_india.repository.NoticeRepository;
import com.example.atomy_india.websocket.LiveSyncWebSocketHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/notices")
@CrossOrigin(origins = "*")
public class NoticeController {

    @Autowired
    private NoticeRepository noticeRepository;

    @Autowired
    private LiveSyncWebSocketHandler liveSyncWebSocketHandler;

    private final List<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    private static Comparator<Notice> noticeComparator() {
        return (a, b) -> {
            if (a.isPinned() != b.isPinned()) {
                return a.isPinned() ? -1 : 1;
            }
            String ua = a.getUpdatedAt() != null ? a.getUpdatedAt() : (a.getCreatedAt() != null ? a.getCreatedAt() : "");
            String ub = b.getUpdatedAt() != null ? b.getUpdatedAt() : (b.getCreatedAt() != null ? b.getCreatedAt() : "");
            return ub.compareTo(ua);
        };
    }

    private static boolean isNotExpired(Notice notice) {
        String exp = notice.getExpiryDate();
        if (exp == null || exp.trim().isEmpty()) {
            return true;
        }
        try {
            LocalDate expiry = LocalDate.parse(exp.trim());
            return !expiry.isBefore(LocalDate.now());
        } catch (Exception e) {
            return true;
        }
    }

    private static boolean matchesAudience(Notice notice, String requestedAudience) {
        if (requestedAudience == null || requestedAudience.trim().isEmpty()) {
            return true;
        }
        String req = requestedAudience.trim().toUpperCase();
        if ("ALL".equals(req)) {
            return true;
        }
        String aud = notice.getAudience() != null && !notice.getAudience().trim().isEmpty()
                ? notice.getAudience().trim().toUpperCase()
                : "CUSTOMER";
        return "ALL".equals(aud) || req.equals(aud);
    }

    private void broadcastNoticeUpdate() {
        List<SseEmitter> dead = new ArrayList<>();
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name("notices-updated").data("refresh"));
            } catch (IOException | IllegalStateException ex) {
                dead.add(emitter);
            }
        }
        emitters.removeAll(dead);
        liveSyncWebSocketHandler.broadcast("NOTICE_UPDATED");
    }

    @GetMapping
    public ResponseEntity<List<Notice>> getAllNotices(
            @RequestParam(value = "publishedOnly", required = false, defaultValue = "false") boolean publishedOnly,
            @RequestParam(value = "audience", required = false) String audience) {
        List<Notice> list = noticeRepository.findAll();
        if (publishedOnly) {
            list = list.stream()
                    .filter(n -> "PUBLISHED".equalsIgnoreCase(n.getStatus()))
                    .filter(NoticeController::isNotExpired)
                    .collect(Collectors.toList());
        }
        if (audience != null && !audience.trim().isEmpty()) {
            list = list.stream()
                    .filter(n -> matchesAudience(n, audience))
                    .collect(Collectors.toList());
        }
        list.sort(noticeComparator());
        return ResponseEntity.ok(list);
    }

    @GetMapping("/published")
    public ResponseEntity<List<Notice>> getPublishedNotices(
            @RequestParam(value = "audience", required = false, defaultValue = "CUSTOMER") String audience) {
        List<Notice> list = noticeRepository.findByStatusIgnoreCase("PUBLISHED").stream()
                .filter(NoticeController::isNotExpired)
                .filter(n -> matchesAudience(n, audience))
                .sorted(noticeComparator())
                .collect(Collectors.toList());
        return ResponseEntity.ok(list);
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamNotices() {
        SseEmitter emitter = new SseEmitter(0L); // No timeout; client reconnects automatically
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError((e) -> emitters.remove(emitter));
        try {
            emitter.send(SseEmitter.event().name("connected").data("ok"));
        } catch (IOException e) {
            emitters.remove(emitter);
        }
        return emitter;
    }

    @PostMapping
    public ResponseEntity<Notice> createNotice(@RequestBody Notice payload) {
        String now = Instant.now().toString();
        if (payload.getId() == null || payload.getId().trim().isEmpty()) {
            payload.setId("NTC-" + System.currentTimeMillis());
        }
        if (payload.getCategory() == null || payload.getCategory().trim().isEmpty()) {
            payload.setCategory("COMPANY");
        }
        if (payload.getStatus() == null || payload.getStatus().trim().isEmpty()) {
            payload.setStatus("PUBLISHED");
        }
        if (payload.getAudience() == null || payload.getAudience().trim().isEmpty()) {
            payload.setAudience("CUSTOMER");
        } else {
            payload.setAudience(payload.getAudience().trim().toUpperCase());
        }
        payload.setTitle(payload.getTitle() != null ? payload.getTitle().trim() : "");
        payload.setMessage(payload.getMessage() != null ? payload.getMessage().trim() : "");
        payload.setCreatedAt(now);
        payload.setUpdatedAt(now);

        Notice saved = noticeRepository.save(payload);
        broadcastNoticeUpdate();
        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Notice> updateNotice(@PathVariable String id, @RequestBody Notice payload) {
        Optional<Notice> opt = noticeRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Notice existing = opt.get();
        if (payload.getTitle() != null) existing.setTitle(payload.getTitle().trim());
        if (payload.getCategory() != null) existing.setCategory(payload.getCategory());
        if (payload.getMessage() != null) existing.setMessage(payload.getMessage().trim());
        existing.setPinned(payload.isPinned());
        existing.setShowInTicker(payload.isShowInTicker());
        if (payload.getStatus() != null) existing.setStatus(payload.getStatus());
        if (payload.getAudience() != null && !payload.getAudience().trim().isEmpty()) {
            existing.setAudience(payload.getAudience().trim().toUpperCase());
        }
        existing.setExpiryDate(payload.getExpiryDate() != null ? payload.getExpiryDate() : "");
        if (payload.getImageUrl() != null) {
            existing.setImageUrl(payload.getImageUrl());
        }
        existing.setUpdatedAt(Instant.now().toString());

        Notice saved = noticeRepository.save(existing);
        broadcastNoticeUpdate();
        return ResponseEntity.ok(saved);
    }

    @PatchMapping("/{id}/pin")
    public ResponseEntity<Notice> togglePin(@PathVariable String id) {
        Optional<Notice> opt = noticeRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Notice existing = opt.get();
        existing.setPinned(!existing.isPinned());
        existing.setUpdatedAt(Instant.now().toString());
        Notice saved = noticeRepository.save(existing);
        broadcastNoticeUpdate();
        return ResponseEntity.ok(saved);
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<Notice> toggleStatus(@PathVariable String id) {
        Optional<Notice> opt = noticeRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Notice existing = opt.get();
        String nextStatus = "PUBLISHED".equalsIgnoreCase(existing.getStatus()) ? "DRAFT" : "PUBLISHED";
        existing.setStatus(nextStatus);
        existing.setUpdatedAt(Instant.now().toString());
        Notice saved = noticeRepository.save(existing);
        broadcastNoticeUpdate();
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, Object>> deleteNotice(@PathVariable String id) {
        if (!noticeRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        noticeRepository.deleteById(id);
        broadcastNoticeUpdate();
        Map<String, Object> resp = new HashMap<>();
        resp.put("deleted", true);
        resp.put("id", id);
        return ResponseEntity.ok(resp);
    }
}
