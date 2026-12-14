package com.example.atomy_india.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.core.mapping.Field;
import java.time.LocalDateTime;

@Document(collection = "customers")
public class CustomerUser {

    @Id
    private String id;

    @Indexed(unique = true)
    @Field("customer_id")
    private String customerId; // e.g. CUST-20261009-4821

    @Field("full_name")
    private String fullName;

    private String name;

    @Indexed(unique = true)
    private String username;

    @Indexed(unique = true)
    private String email;

    private String phone;

    private String password;

    private String address;

    private String city;

    private String state;

    private String pincode;

    private String gender;

    private String dob;

    private String role; // CUSTOMER

    @Field("is_member")
    private Boolean isMember = false;

    @Field("registration_source")
    private String registrationSource; // EMAIL_SIGNUP | GOOGLE_OAUTH | MANUAL

    @Field("created_at")
    private LocalDateTime createdAt;

    @Field("last_login_at")
    private LocalDateTime lastLoginAt;

    @Field("wallet_balance")
    private Double walletBalance = 0.0;

    @Field("redeemed_pv")
    private Long redeemedPv = 0L;

    @Field("delivery_pin")
    private String deliveryPin;

    public CustomerUser() {
        this.createdAt = LocalDateTime.now();
        this.role = "CUSTOMER";
        this.isMember = false;
        this.registrationSource = "EMAIL_SIGNUP";
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getCustomerId() {
        return customerId;
    }

    public void setCustomerId(String customerId) {
        this.customerId = customerId;
    }

    public String getFullName() {
        if (fullName != null && !fullName.trim().isEmpty()) {
            return fullName;
        }
        return name;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
        if (this.name == null || this.name.trim().isEmpty()) {
            this.name = fullName;
        }
    }

    public String getName() {
        if (name != null && !name.trim().isEmpty()) {
            return name;
        }
        return fullName;
    }

    public void setName(String name) {
        this.name = name;
        if (this.fullName == null || this.fullName.trim().isEmpty()) {
            this.fullName = name;
        }
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    public String getState() {
        return state;
    }

    public void setState(String state) {
        this.state = state;
    }

    public String getPincode() {
        return pincode;
    }

    public void setPincode(String pincode) {
        this.pincode = pincode;
    }

    public String getGender() {
        return gender;
    }

    public void setGender(String gender) {
        this.gender = gender;
    }

    public String getDob() {
        return dob;
    }

    public void setDob(String dob) {
        this.dob = dob;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public Boolean getIsMember() {
        return isMember;
    }

    public void setIsMember(Boolean member) {
        isMember = member;
    }

    public String getRegistrationSource() {
        return registrationSource;
    }

    public void setRegistrationSource(String registrationSource) {
        this.registrationSource = registrationSource;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getLastLoginAt() {
        return lastLoginAt;
    }

    public void setLastLoginAt(LocalDateTime lastLoginAt) {
        this.lastLoginAt = lastLoginAt;
    }

    public Double getWalletBalance() {
        return walletBalance != null ? walletBalance : 0.0;
    }

    public void setWalletBalance(Double walletBalance) {
        this.walletBalance = walletBalance != null ? walletBalance : 0.0;
    }

    public Long getRedeemedPv() {
        return redeemedPv != null ? redeemedPv : 0L;
    }

    public void setRedeemedPv(Long redeemedPv) {
        this.redeemedPv = redeemedPv != null ? redeemedPv : 0L;
    }

    public String getDeliveryPin() {
        return deliveryPin;
    }

    public void setDeliveryPin(String deliveryPin) {
        this.deliveryPin = deliveryPin;
    }
}
