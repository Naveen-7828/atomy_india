package com.example.atomy_india.websocket;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
public class LiveSyncInterceptor implements HandlerInterceptor {

    @Autowired
    private LiveSyncWebSocketHandler liveSyncWebSocketHandler;

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        if (ex != null || response.getStatus() < 200 || response.getStatus() >= 300) {
            return;
        }
        String method = request.getMethod();
        if (!"POST".equalsIgnoreCase(method) && !"PUT".equalsIgnoreCase(method)
                && !"PATCH".equalsIgnoreCase(method) && !"DELETE".equalsIgnoreCase(method)) {
            return;
        }
        String uri = request.getRequestURI();
        if (uri == null) return;

        if (uri.startsWith("/api/admin/orders") || uri.startsWith("/api/distributor/orders")) {
            liveSyncWebSocketHandler.broadcast("ORDER_UPDATED");
        } else if (uri.startsWith("/api/admin/pincodes") || uri.contains("/refer-onboard") || uri.contains("/referral-applications") || uri.contains("/commission") || uri.contains("/leave-status")) {
            liveSyncWebSocketHandler.broadcast("DISTRIBUTOR_UPDATED");
        } else if (uri.startsWith("/api/distributor/inventory") || uri.startsWith("/api/distributor/warehouse-purchase")) {
            liveSyncWebSocketHandler.broadcast("INVENTORY_UPDATED");
            liveSyncWebSocketHandler.broadcast("PRODUCT_UPDATED");
        } else if (uri.startsWith("/api/coupons")) {
            liveSyncWebSocketHandler.broadcast("COUPON_UPDATED");
        } else if (uri.startsWith("/api/admin/membership") || uri.startsWith("/api/customer/membership")) {
            liveSyncWebSocketHandler.broadcast("MEMBERSHIP_UPDATED");
        } else if (uri.startsWith("/api/admin/support") || uri.startsWith("/api/support") || uri.startsWith("/api/distributor/tickets")) {
            liveSyncWebSocketHandler.broadcast("TICKET_UPDATED");
        }
    }
}
