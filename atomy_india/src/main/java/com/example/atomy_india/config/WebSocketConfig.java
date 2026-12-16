package com.example.atomy_india.config;

import com.example.atomy_india.websocket.LiveSyncInterceptor;
import com.example.atomy_india.websocket.LiveSyncWebSocketHandler;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer, WebMvcConfigurer {

    @Autowired
    private LiveSyncWebSocketHandler liveSyncWebSocketHandler;

    @Autowired
    private LiveSyncInterceptor liveSyncInterceptor;

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(liveSyncWebSocketHandler, "/ws/sync", "/api/ws/sync")
                .setAllowedOriginPatterns("*");
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(liveSyncInterceptor).addPathPatterns("/api/**");
    }
}
