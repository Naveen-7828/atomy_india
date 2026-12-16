package com.example.atomy_india.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;

import java.time.Instant;

@Document(collection = "notices")
public class Notice {

    @Id
    private String id;

    private String title;

    private String category; // PRODUCT, OFFER, EVENT, WARNING, COMPANY

    private String message;

    private boolean pinned;

    @Field("show_in_ticker")
    private boolean showInTicker;

    private String status; // PUBLISHED, DRAFT

    private String audience; // CUSTOMER, DISTRIBUTOR, ALL

    @Field("expiry_date")
    private String expiryDate; // YYYY-MM-DD or empty

    @Field("image_url")
    private String imageUrl;

    @Field("created_at")
    private String createdAt;

    @Field("updated_at")
    private String updatedAt;

    public Notice() {
        String now = Instant.now().toString();
        this.createdAt = now;
        this.updatedAt = now;
        this.status = "PUBLISHED";
        this.category = "COMPANY";
        this.audience = "CUSTOMER";
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public boolean isPinned() {
        return pinned;
    }

    public void setPinned(boolean pinned) {
        this.pinned = pinned;
    }

    public boolean isShowInTicker() {
        return showInTicker;
    }

    public void setShowInTicker(boolean showInTicker) {
        this.showInTicker = showInTicker;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getAudience() {
        return audience;
    }

    public void setAudience(String audience) {
        this.audience = audience;
    }

    public String getExpiryDate() {
        return expiryDate;
    }

    public void setExpiryDate(String expiryDate) {
        this.expiryDate = expiryDate;
    }

    public String getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(String createdAt) {
        this.createdAt = createdAt;
    }

    public String getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(String updatedAt) {
        this.updatedAt = updatedAt;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public void setImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }
}
