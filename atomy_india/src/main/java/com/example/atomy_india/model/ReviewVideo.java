package com.example.atomy_india.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Document(collection = "review_videos")
public class ReviewVideo {

    @Id
    private String id;
    private String title;
    private String description;
    private String productId;
    private String productName;
    private String productImage;
    private String category;
    private String authorId;
    private String authorName;
    private String authorRole = "CUSTOMER";
    private String videoUrl;
    private String thumbnailUrl;
    private String fileId;
    private String contentType;
    private Integer likesCount = 0;
    private Integer viewsCount = 0;
    private LocalDateTime createdAt = LocalDateTime.now(ZoneId.of("Asia/Kolkata"));
    private String originalLanguage;
    private String translationStatus = "NONE";
    private Map<String, TranslatedTrack> translations = new HashMap<>();

    public static class CaptionSegment {
        private double startSec;
        private double endSec;
        private String text;

        public CaptionSegment() {}

        public CaptionSegment(double startSec, double endSec, String text) {
            this.startSec = startSec;
            this.endSec = endSec;
            this.text = text;
        }

        public double getStartSec() { return startSec; }
        public void setStartSec(double startSec) { this.startSec = startSec; }

        public double getEndSec() { return endSec; }
        public void setEndSec(double endSec) { this.endSec = endSec; }

        public String getText() { return text; }
        public void setText(String text) { this.text = text; }
    }

    public static class TranslatedTrack {
        private String title;
        private String description;
        private List<CaptionSegment> captions = new ArrayList<>();
        private String dubbedAudioFileId;
        private String dubbedAudioUrl;

        public TranslatedTrack() {}

        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }

        public String getDescription() { return description; }
        public void setDescription(String description) { this.description = description; }

        public List<CaptionSegment> getCaptions() { return captions; }
        public void setCaptions(List<CaptionSegment> captions) {
            this.captions = captions != null ? captions : new ArrayList<>();
        }

        public String getDubbedAudioFileId() { return dubbedAudioFileId; }
        public void setDubbedAudioFileId(String dubbedAudioFileId) { this.dubbedAudioFileId = dubbedAudioFileId; }

        public String getDubbedAudioUrl() { return dubbedAudioUrl; }
        public void setDubbedAudioUrl(String dubbedAudioUrl) { this.dubbedAudioUrl = dubbedAudioUrl; }
    }

    public ReviewVideo() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getProductId() { return productId; }
    public void setProductId(String productId) { this.productId = productId; }

    public String getProductName() { return productName; }
    public void setProductName(String productName) { this.productName = productName; }

    public String getProductImage() { return productImage; }
    public void setProductImage(String productImage) { this.productImage = productImage; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getAuthorId() { return authorId; }
    public void setAuthorId(String authorId) { this.authorId = authorId; }

    public String getAuthorName() { return authorName; }
    public void setAuthorName(String authorName) { this.authorName = authorName; }

    public String getAuthorRole() { return authorRole != null ? authorRole : "CUSTOMER"; }
    public void setAuthorRole(String authorRole) { this.authorRole = authorRole; }

    public String getVideoUrl() { return videoUrl; }
    public void setVideoUrl(String videoUrl) { this.videoUrl = videoUrl; }

    public String getThumbnailUrl() { return thumbnailUrl; }
    public void setThumbnailUrl(String thumbnailUrl) { this.thumbnailUrl = thumbnailUrl; }

    public String getFileId() { return fileId; }
    public void setFileId(String fileId) { this.fileId = fileId; }

    public String getContentType() { return contentType; }
    public void setContentType(String contentType) { this.contentType = contentType; }

    public Integer getLikesCount() { return likesCount != null ? likesCount : 0; }
    public void setLikesCount(Integer likesCount) { this.likesCount = likesCount; }

    public Integer getViewsCount() { return viewsCount != null ? viewsCount : 0; }
    public void setViewsCount(Integer viewsCount) { this.viewsCount = viewsCount; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public String getOriginalLanguage() { return originalLanguage; }
    public void setOriginalLanguage(String originalLanguage) { this.originalLanguage = originalLanguage; }

    public String getTranslationStatus() { return translationStatus != null ? translationStatus : "NONE"; }
    public void setTranslationStatus(String translationStatus) { this.translationStatus = translationStatus; }

    public Map<String, TranslatedTrack> getTranslations() {
        if (translations == null) translations = new HashMap<>();
        return translations;
    }
    public void setTranslations(Map<String, TranslatedTrack> translations) {
        this.translations = translations != null ? translations : new HashMap<>();
    }
}
