package com.example.atomy_india.controller;

import com.example.atomy_india.model.ReviewVideo;
import com.example.atomy_india.repository.ReviewVideoRepository;
import com.example.atomy_india.service.ReviewVideoTranslationService;
import com.mongodb.client.gridfs.model.GridFSFile;
import org.bson.types.ObjectId;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.gridfs.GridFsResource;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpRange;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/review-videos")
@CrossOrigin(origins = "*")
public class ReviewVideoController {

    @Autowired
    private ReviewVideoRepository reviewVideoRepository;

    @Autowired
    private GridFsTemplate gridFsTemplate;

    @Autowired
    private ReviewVideoTranslationService translationService;

    @GetMapping
    public ResponseEntity<List<ReviewVideo>> listVideos(
            @RequestParam(required = false) String productId,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String q) {
        List<ReviewVideo> videos = (productId != null && !productId.trim().isEmpty())
                ? reviewVideoRepository.findByProductIdOrderByCreatedAtDesc(productId.trim())
                : reviewVideoRepository.findAllByOrderByCreatedAtDesc();

        if (category != null && !category.trim().isEmpty() && !category.equalsIgnoreCase("ALL")) {
            String catLower = category.trim().toLowerCase();
            videos = videos.stream()
                    .filter(v -> v.getCategory() != null && v.getCategory().toLowerCase().contains(catLower))
                    .collect(Collectors.toList());
        }

        if (q != null && !q.trim().isEmpty()) {
            String ql = q.trim().toLowerCase();
            videos = videos.stream()
                    .filter(v -> contains(v.getTitle(), ql) ||
                            contains(v.getDescription(), ql) ||
                            contains(v.getProductName(), ql) ||
                            contains(v.getProductId(), ql) ||
                            contains(v.getAuthorName(), ql) ||
                            contains(v.getCategory(), ql))
                    .collect(Collectors.toList());
        }

        for (ReviewVideo v : videos) {
            String st = v.getTranslationStatus();
            if ((st == null || st.isBlank() || "NONE".equalsIgnoreCase(st))
                    && v.getFileId() != null && !v.getFileId().isBlank()
                    && (v.getTranslations() == null || v.getTranslations().isEmpty())) {
                translationService.processVideoInBackground(v.getId());
            }
        }

        return ResponseEntity.ok(videos);
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> uploadVideo(
            @RequestParam("file") MultipartFile file,
            @RequestParam("title") String title,
            @RequestParam(value = "description", required = false, defaultValue = "") String description,
            @RequestParam(value = "productId", required = false, defaultValue = "") String productId,
            @RequestParam(value = "productName", required = false, defaultValue = "") String productName,
            @RequestParam(value = "productImage", required = false, defaultValue = "") String productImage,
            @RequestParam(value = "category", required = false, defaultValue = "Atomy") String category,
            @RequestParam(value = "authorId", required = false, defaultValue = "") String authorId,
            @RequestParam(value = "authorName", required = false, defaultValue = "Verified Customer") String authorName,
            @RequestParam(value = "authorRole", required = false, defaultValue = "CUSTOMER") String authorRole) {
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Video file is required"));
        }
        if (title == null || title.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Title is required"));
        }

        try {
            String rawCt = file.getContentType() != null ? file.getContentType().trim().toLowerCase() : "";
            String filename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "review.mp4";
            String contentType = (rawCt.startsWith("video/") || rawCt.startsWith("audio/"))
                    ? rawCt
                    : (filename.toLowerCase().endsWith(".webm") ? "video/webm" : "video/mp4");
            ObjectId fileId = gridFsTemplate.store(file.getInputStream(), filename, contentType);

            ReviewVideo video = new ReviewVideo();
            video.setTitle(title.trim());
            video.setDescription(description.trim());
            video.setProductId(productId.trim());
            video.setProductName(productName.trim());
            video.setProductImage(productImage.trim());
            video.setThumbnailUrl(productImage.trim());
            video.setCategory(category.trim().isEmpty() ? "Atomy" : category.trim());
            video.setAuthorId(authorId.trim());
            video.setAuthorName(authorName.trim().isEmpty() ? "Verified Customer" : authorName.trim());
            video.setAuthorRole(authorRole.trim().isEmpty() ? "CUSTOMER" : authorRole.trim().toUpperCase());
            video.setFileId(fileId.toHexString());
            video.setContentType(contentType);
            video.setVideoUrl("/api/review-videos/stream/" + fileId.toHexString());
            video.setLikesCount(0);
            video.setViewsCount(0);
            video.setCreatedAt(LocalDateTime.now(ZoneId.of("Asia/Kolkata")));

            ReviewVideo saved = reviewVideoRepository.save(video);
            translationService.processVideoInBackground(saved.getId());
            return ResponseEntity.ok(saved);
        } catch (IOException e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "Failed to store video: " + e.getMessage()));
        }
    }

    @PostMapping
    public ResponseEntity<?> createVideoMetadata(@RequestBody ReviewVideo req) {
        if (req.getTitle() == null || req.getTitle().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Title is required"));
        }
        if (req.getVideoUrl() == null || req.getVideoUrl().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Video URL is required"));
        }
        req.setId(null);
        req.setCreatedAt(LocalDateTime.now(ZoneId.of("Asia/Kolkata")));
        if (req.getLikesCount() == null)
            req.setLikesCount(0);
        if (req.getViewsCount() == null)
            req.setViewsCount(0);
        return ResponseEntity.ok(reviewVideoRepository.save(req));
    }

    @GetMapping("/stream/{fileId}")
    public ResponseEntity<?> streamVideo(@PathVariable String fileId, @RequestHeader HttpHeaders headers) {
        try {
            GridFSFile gridFsFile = gridFsTemplate.findOne(new Query(Criteria.where("_id").is(new ObjectId(fileId))));
            if (gridFsFile == null) {
                return ResponseEntity.notFound().build();
            }
            GridFsResource resource = gridFsTemplate.getResource(gridFsFile);
            String ct = resource.getContentType() != null ? resource.getContentType() : "video/mp4";
            MediaType mediaType = MediaType.parseMediaType(ct);
            long contentLength = gridFsFile.getLength();
            List<HttpRange> ranges = headers != null ? headers.getRange() : List.of();
            if (ranges != null && !ranges.isEmpty() && contentLength > 0) {
                HttpRange range = ranges.get(0);
                long start = range.getRangeStart(contentLength);
                long end = Math.min(range.getRangeEnd(contentLength), contentLength - 1);
                long chunkSize = Math.min(2L * 1024L * 1024L, end - start + 1);
                long rangeEnd = start + chunkSize - 1;
                try (java.io.InputStream is = resource.getInputStream()) {
                    is.skipNBytes(start);
                    byte[] buffer = is.readNBytes((int) chunkSize);
                    return ResponseEntity.status(HttpStatus.PARTIAL_CONTENT)
                            .contentType(mediaType)
                            .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                            .header(HttpHeaders.CONTENT_RANGE, "bytes " + start + "-" + (start + buffer.length - 1) + "/" + contentLength)
                            .contentLength(buffer.length)
                            .body(buffer);
                } catch (IOException e) {
                    return ResponseEntity.internalServerError().body(Map.of("error", "Failed to stream video range"));
                }
            }
            return ResponseEntity.ok()
                    .contentType(mediaType)
                    .header(HttpHeaders.ACCEPT_RANGES, "bytes")
                    .contentLength(contentLength)
                    .body(resource);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid file ID"));
        }
    }

    @PostMapping("/{id}/like")
    public ResponseEntity<?> toggleLike(@PathVariable String id,
            @RequestParam(defaultValue = "true") boolean increment) {
        Optional<ReviewVideo> opt = reviewVideoRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        ReviewVideo v = opt.get();
        int next = v.getLikesCount() + (increment ? 1 : -1);
        v.setLikesCount(Math.max(0, next));
        return ResponseEntity.ok(reviewVideoRepository.save(v));
    }

    @PostMapping("/{id}/translate")
    public ResponseEntity<?> translateVideo(
            @PathVariable String id,
            @RequestParam(defaultValue = "false") boolean force) {
        Optional<ReviewVideo> opt = reviewVideoRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        ReviewVideo v = opt.get();
        if (!force && v.getTranslations() != null
                && v.getTranslations().containsKey("en")
                && v.getTranslations().containsKey("ta")
                && v.getTranslations().containsKey("hi")) {
            return ResponseEntity.ok(v);
        }
        try {
            ReviewVideoTranslationService.TranslationResult result = translationService.generateTranslations(v);
            if (result.originalLanguage != null && !result.originalLanguage.isBlank()) {
                v.setOriginalLanguage(result.originalLanguage);
            }
            v.getTranslations().putAll(result.tracks);
            return ResponseEntity.ok(reviewVideoRepository.save(v));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(503).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Translation failed: " + e.getMessage()));
        }
    }

    @PostMapping("/{id}/dub")
    public ResponseEntity<?> dubVideo(
            @PathVariable String id,
            @RequestParam String lang,
            @RequestParam(defaultValue = "false") boolean force) {
        String code = lang == null ? "" : lang.trim().toLowerCase();
        if (!code.equals("en") && !code.equals("ta") && !code.equals("hi")) {
            return ResponseEntity.badRequest().body(Map.of("error", "Unsupported language: " + lang));
        }
        Optional<ReviewVideo> opt = reviewVideoRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        ReviewVideo v = opt.get();
        try {
            if (v.getTranslations() == null || !v.getTranslations().containsKey(code)) {
                ReviewVideoTranslationService.TranslationResult result = translationService.generateTranslations(v);
                if (result.originalLanguage != null && !result.originalLanguage.isBlank()) {
                    v.setOriginalLanguage(result.originalLanguage);
                }
                v.getTranslations().putAll(result.tracks);
            }
            if (v.getOriginalLanguage() != null && code.equalsIgnoreCase(v.getOriginalLanguage().trim())) {
                return ResponseEntity.ok(reviewVideoRepository.save(v));
            }
            ReviewVideo.TranslatedTrack track = v.getTranslations().get(code);
            if (track == null) {
                return ResponseEntity.internalServerError()
                        .body(Map.of("error", "Translation track unavailable for " + code));
            }
            if (!force && track.getDubbedAudioUrl() != null && !track.getDubbedAudioUrl().isBlank()) {
                return ResponseEntity.ok(v);
            }
            String fileId = translationService.generateDubbedAudioToGridFs(v, code, track);
            track.setDubbedAudioFileId(fileId);
            track.setDubbedAudioUrl("/api/review-videos/stream/" + fileId);
            return ResponseEntity.ok(reviewVideoRepository.save(v));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(503).body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Dubbing failed: " + e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteVideo(@PathVariable String id) {
        Optional<ReviewVideo> opt = reviewVideoRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        ReviewVideo v = opt.get();
        if (v.getFileId() != null && !v.getFileId().isEmpty()) {
            try {
                gridFsTemplate.delete(new Query(Criteria.where("_id").is(new ObjectId(v.getFileId()))));
            } catch (IllegalArgumentException ignored) {
            }
        }
        reviewVideoRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("success", true));
    }

    private boolean contains(String field, String q) {
        return field != null && field.toLowerCase().contains(q);
    }
}
