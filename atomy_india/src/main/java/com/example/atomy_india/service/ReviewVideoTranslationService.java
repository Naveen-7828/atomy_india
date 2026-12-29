package com.example.atomy_india.service;

import com.example.atomy_india.model.ReviewVideo;
import com.example.atomy_india.model.ReviewVideo.CaptionSegment;
import com.example.atomy_india.model.ReviewVideo.TranslatedTrack;
import com.example.atomy_india.repository.ReviewVideoRepository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import com.mongodb.client.gridfs.model.GridFSFile;
import org.bson.types.ObjectId;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.gridfs.GridFsResource;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class ReviewVideoTranslationService {

    @Value("${gemini.api.key:}")
    private String geminiApiKey;

    @Value("${gemini.model:gemini-flash-latest}")
    private String geminiModel;

    @Value("${gemini.tts.model:gemini-2.5-flash-preview-tts}")
    private String geminiTtsModel;

    @Autowired
    private GridFsTemplate gridFsTemplate;

    @Autowired
    private ReviewVideoRepository reviewVideoRepository;

    private final Set<String> inFlightIds = ConcurrentHashMap.newKeySet();

    @Async
    public void processVideoInBackground(String videoId) {
        if (geminiApiKey == null || geminiApiKey.trim().isEmpty() || videoId == null || videoId.isBlank()) {
            return;
        }
        if (!inFlightIds.add(videoId)) {
            return;
        }
        try {
            Optional<ReviewVideo> opt = reviewVideoRepository.findById(videoId);
            if (opt.isEmpty()) return;
            ReviewVideo video = opt.get();
            video.setTranslationStatus("PROCESSING");
            reviewVideoRepository.save(video);

            for (int attempt = 1; attempt <= 3; attempt++) {
                try {
                    TranslationResult result = generateTranslations(video);
                    if (result.originalLanguage != null && !result.originalLanguage.isBlank()) {
                        video.setOriginalLanguage(result.originalLanguage);
                    }
                    video.getTranslations().putAll(result.tracks);
                    String origLang = video.getOriginalLanguage() != null ? video.getOriginalLanguage().trim().toLowerCase() : "";
                    for (String lang : List.of("en", "ta", "hi")) {
                        if (lang.equals(origLang)) continue; // Never dub the original spoken language
                        TranslatedTrack track = video.getTranslations().get(lang);
                        if (track != null && (track.getDubbedAudioUrl() == null || track.getDubbedAudioUrl().isBlank())) {
                            try {
                                String fileId = generateDubbedAudioToGridFs(video, lang, track);
                                track.setDubbedAudioFileId(fileId);
                                track.setDubbedAudioUrl("/api/review-videos/stream/" + fileId);
                            } catch (Exception ignored) {}
                        }
                    }
                    video.setTranslationStatus("READY");
                    reviewVideoRepository.save(video);
                    return;
                } catch (Exception e) {
                    if (attempt < 3) {
                        try {
                            Thread.sleep(attempt * 5000L);
                        } catch (InterruptedException ie) {
                            Thread.currentThread().interrupt();
                            break;
                        }
                    }
                }
            }
            video.setTranslationStatus("FAILED");
            reviewVideoRepository.save(video);
        } finally {
            inFlightIds.remove(videoId);
        }
    }

    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(20))
            .build();

    public static class TranslationResult {
        public String originalLanguage;
        public Map<String, TranslatedTrack> tracks = new HashMap<>();
    }

    public TranslationResult generateTranslations(ReviewVideo video) throws Exception {
        if (geminiApiKey == null || geminiApiKey.trim().isEmpty()) {
            throw new IllegalStateException(
                    "Gemini API key not configured. Add gemini.api.key=YOUR_KEY in application-local.properties."
            );
        }

        byte[] videoBytes = loadVideoBytes(video);
        String rawMime = video.getContentType() != null ? video.getContentType().trim().toLowerCase() : "";
        String mimeType = (rawMime.startsWith("video/") || rawMime.startsWith("audio/"))
                ? rawMime
                : "video/mp4";

        String prompt = "You are translating an Atomy India product review video into 3 languages: "
                + "English (en), Tamil (ta, in Tamil script), and Hindi (hi, in Devanagari script).\n"
                + "Original Title: " + safe(video.getTitle()) + "\n"
                + "Original Description: " + safe(video.getDescription()) + "\n"
                + "Product Name: " + safe(video.getProductName()) + "\n\n"
                + "Listen carefully to the ENTIRE video from 0:00 to the end (do not skip or summarize) and:\n"
                + "1. Detect the primary spoken language of the video: return \"ta\" for Tamil, \"hi\" for Hindi, or \"en\" for English.\n"
                + "2. Translate the title and description naturally into en, ta, and hi.\n"
                + "3. Generate complete, sentence-by-sentence subtitle segments (captions) covering the FULL video duration from start to end with startSec, endSec (numbers in seconds), and text in en, ta, and hi.\n"
                + "Return STRICT JSON matching this exact structure:\n"
                + "{\n"
                + "  \"originalLanguage\": \"ta\",\n"
                + "  \"en\": { \"title\": \"...\", \"description\": \"...\", \"captions\": [{\"startSec\": 0.0, \"endSec\": 3.5, \"text\": \"...\"}] },\n"
                + "  \"ta\": { \"title\": \"...\", \"description\": \"...\", \"captions\": [{\"startSec\": 0.0, \"endSec\": 3.5, \"text\": \"...\"}] },\n"
                + "  \"hi\": { \"title\": \"...\", \"description\": \"...\", \"captions\": [{\"startSec\": 0.0, \"endSec\": 3.5, \"text\": \"...\"}] }\n"
                + "}";

        List<Map<String, Object>> parts = new ArrayList<>();
        if (videoBytes != null && videoBytes.length > 0) {
            if (videoBytes.length <= 15 * 1024 * 1024) {
                parts.add(Map.of(
                        "inline_data", Map.of(
                                "mime_type", mimeType,
                                "data", Base64.getEncoder().encodeToString(videoBytes)
                        )
                ));
            } else {
                String fileUri = uploadToGeminiFilesApi(videoBytes, mimeType, safe(video.getTitle()));
                if (fileUri != null && !fileUri.isBlank()) {
                    parts.add(Map.of(
                            "file_data", Map.of(
                                    "mime_type", mimeType,
                                    "file_uri", fileUri
                            )
                    ));
                }
            }
        }
        parts.add(Map.of("text", prompt));

        Map<String, Object> body = Map.of(
                "contents", List.of(Map.of("parts", parts)),
                "generationConfig", Map.of("responseMimeType", "application/json")
        );
        String payload = mapper.writeValueAsString(body);

        List<String> candidateModels = new ArrayList<>();
        if (geminiModel != null && !geminiModel.isBlank()) candidateModels.add(geminiModel.trim());
        for (String fallback : List.of("gemini-3-flash-preview", "gemini-3.5-flash", "gemini-flash-latest")) {
            if (!candidateModels.contains(fallback)) candidateModels.add(fallback);
        }

        HttpResponse<String> response = null;
        for (String model : candidateModels) {
            String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/"
                    + model
                    + ":generateContent?key="
                    + geminiApiKey.trim();

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .timeout(Duration.ofSeconds(90))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(payload))
                    .build();

            response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                break;
            }
            if (response.statusCode() != 503 && response.statusCode() != 429 && response.statusCode() != 404) {
                break;
            }
        }
        if (response == null || response.statusCode() < 200 || response.statusCode() >= 300) {
            int code = response != null ? response.statusCode() : 500;
            String errBody = response != null ? response.body() : "No response";
            throw new RuntimeException("Gemini API error (" + code + "): " + errBody);
        }

        JsonNode root = mapper.readTree(response.body());
        String jsonText = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asString("");
        if (jsonText.isBlank()) {
            throw new RuntimeException("Empty translation response from Gemini");
        }

        JsonNode parsed = mapper.readTree(jsonText);
        TranslationResult out = new TranslationResult();
        String detected = parsed.path("originalLanguage").asString("").trim().toLowerCase();
        if (detected.equals("ta") || detected.equals("hi") || detected.equals("en")) {
            out.originalLanguage = detected;
        }
        for (String lang : List.of("en", "ta", "hi")) {
            JsonNode langNode = parsed.path(lang);
            if (!langNode.isMissingNode() && langNode.isObject()) {
                TranslatedTrack track = new TranslatedTrack();
                track.setTitle(langNode.path("title").asString(video.getTitle()));
                track.setDescription(langNode.path("description").asString(video.getDescription()));
                List<CaptionSegment> segs = new ArrayList<>();
                JsonNode caps = langNode.path("captions");
                if (caps.isArray()) {
                    for (JsonNode c : caps) {
                        String txt = c.path("text").asString("").trim();
                        if (!txt.isEmpty()) {
                            segs.add(new CaptionSegment(
                                    c.path("startSec").asDouble(0.0),
                                    c.path("endSec").asDouble(0.0),
                                    txt
                            ));
                        }
                    }
                }
                track.setCaptions(segs);
                out.tracks.put(lang, track);
            }
        }
        return out;
    }

    private byte[] loadVideoBytes(ReviewVideo video) {
        try {
            if (video.getFileId() != null && !video.getFileId().isBlank()) {
                GridFSFile file = gridFsTemplate.findOne(
                        new Query(Criteria.where("_id").is(new ObjectId(video.getFileId())))
                );
                if (file != null) {
                    GridFsResource res = gridFsTemplate.getResource(file);
                    try (InputStream is = res.getInputStream()) {
                        return is.readAllBytes();
                    }
                }
            }
            if (video.getVideoUrl() != null && video.getVideoUrl().startsWith("http")) {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(video.getVideoUrl()))
                        .timeout(Duration.ofSeconds(30))
                        .GET()
                        .build();
                HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
                if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                    return resp.body();
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    private String uploadToGeminiFilesApi(byte[] bytes, String mimeType, String displayName) {
        try {
            String startUrl = "https://generativelanguage.googleapis.com/upload/v1beta/files?key=" + geminiApiKey.trim();
            String metaJson = mapper.writeValueAsString(Map.of("file", Map.of("display_name", displayName.isEmpty() ? "review_video" : displayName)));
            HttpRequest startReq = HttpRequest.newBuilder()
                    .uri(URI.create(startUrl))
                    .timeout(Duration.ofSeconds(30))
                    .header("X-Goog-Upload-Protocol", "resumable")
                    .header("X-Goog-Upload-Command", "start")
                    .header("X-Goog-Upload-Header-Content-Length", String.valueOf(bytes.length))
                    .header("X-Goog-Upload-Header-Content-Type", mimeType)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(metaJson))
                    .build();
            HttpResponse<String> startResp = httpClient.send(startReq, HttpResponse.BodyHandlers.ofString());
            String uploadUrl = startResp.headers().firstValue("x-goog-upload-url").orElse("");
            if (uploadUrl.isBlank()) return null;

            HttpRequest uploadReq = HttpRequest.newBuilder()
                    .uri(URI.create(uploadUrl))
                    .timeout(Duration.ofSeconds(120))
                    .header("X-Goog-Upload-Offset", "0")
                    .header("X-Goog-Upload-Command", "upload, finalize")
                    .POST(HttpRequest.BodyPublishers.ofByteArray(bytes))
                    .build();
            HttpResponse<String> uploadResp = httpClient.send(uploadReq, HttpResponse.BodyHandlers.ofString());
            if (uploadResp.statusCode() < 200 || uploadResp.statusCode() >= 300) return null;
            JsonNode root = mapper.readTree(uploadResp.body());
            String fileUri = root.path("file").path("uri").asString("");
            String fileName = root.path("file").path("name").asString("");
            String state = root.path("file").path("state").asString("");
            for (int i = 0; i < 15 && "PROCESSING".equalsIgnoreCase(state) && !fileName.isBlank(); i++) {
                Thread.sleep(2000);
                HttpRequest pollReq = HttpRequest.newBuilder()
                        .uri(URI.create("https://generativelanguage.googleapis.com/v1beta/" + fileName + "?key=" + geminiApiKey.trim()))
                        .timeout(Duration.ofSeconds(15))
                        .GET()
                        .build();
                HttpResponse<String> pollResp = httpClient.send(pollReq, HttpResponse.BodyHandlers.ofString());
                if (pollResp.statusCode() >= 200 && pollResp.statusCode() < 300) {
                    JsonNode p = mapper.readTree(pollResp.body());
                    state = p.path("state").asString("");
                    if (!p.path("uri").asString("").isBlank()) fileUri = p.path("uri").asString("");
                }
            }
            return "FAILED".equalsIgnoreCase(state) ? null : fileUri;
        } catch (Exception e) {
            return null;
        }
    }

    private String safe(String s) {
        return s == null ? "" : s.trim();
    }

    public String generateDubbedAudioToGridFs(ReviewVideo video, String lang, TranslatedTrack track) throws Exception {
        if (geminiApiKey == null || geminiApiKey.trim().isEmpty()) {
            throw new IllegalStateException("Gemini API key not configured.");
        }
        StringBuilder script = new StringBuilder();
        if (track.getCaptions() != null && !track.getCaptions().isEmpty()) {
            for (CaptionSegment seg : track.getCaptions()) {
                if (seg.getText() != null && !seg.getText().isBlank()) {
                    script.append(seg.getText().trim()).append(" ");
                }
            }
        }
        if (script.isEmpty()) {
            script.append(safe(track.getTitle())).append(". ").append(safe(track.getDescription()));
        }
        String langName = "ta".equals(lang) ? "Tamil" : "hi".equals(lang) ? "Hindi" : "English";
        String ttsPrompt = "Speak every single word and sentence of this " + langName
                + " narration completely from start to finish without skipping, summarizing, or stopping early:\n"
                + script.toString().trim();

        Map<String, Object> body = Map.of(
                "contents", List.of(Map.of("parts", List.of(Map.of("text", ttsPrompt)))),
                "generationConfig", Map.of("responseModalities", List.of("AUDIO"))
        );

        String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/"
                + geminiTtsModel.trim()
                + ":generateContent?key="
                + geminiApiKey.trim();

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(endpoint))
                .timeout(Duration.ofSeconds(90))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)))
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new RuntimeException("Gemini TTS error (" + response.statusCode() + "): " + response.body());
        }

        JsonNode root = mapper.readTree(response.body());
        String b64 = root.path("candidates").path(0).path("content").path("parts").path(0)
                .path("inlineData").path("data").asString("");
        if (b64.isBlank()) {
            throw new RuntimeException("Empty audio response from Gemini TTS");
        }
        byte[] pcmBytes = Base64.getDecoder().decode(b64);
        byte[] wavBytes = wrapPcmAsWav(pcmBytes, 24000, 1, 16);
        String fname = "dub_" + safe(video.getId()) + "_" + lang + ".wav";
        ObjectId fileId = gridFsTemplate.store(new java.io.ByteArrayInputStream(wavBytes), fname, "audio/wav");
        return fileId.toHexString();
    }

    private byte[] wrapPcmAsWav(byte[] pcmData, int sampleRate, int channels, int bitsPerSample) {
        int byteRate = sampleRate * channels * bitsPerSample / 8;
        int blockAlign = channels * bitsPerSample / 8;
        int dataSize = pcmData.length;
        int chunkSize = 36 + dataSize;
        byte[] wav = new byte[44 + dataSize];
        wav[0] = 'R'; wav[1] = 'I'; wav[2] = 'F'; wav[3] = 'F';
        wav[4] = (byte) (chunkSize & 0xff);
        wav[5] = (byte) ((chunkSize >> 8) & 0xff);
        wav[6] = (byte) ((chunkSize >> 16) & 0xff);
        wav[7] = (byte) ((chunkSize >> 24) & 0xff);
        wav[8] = 'W'; wav[9] = 'A'; wav[10] = 'V'; wav[11] = 'E';
        wav[12] = 'f'; wav[13] = 'm'; wav[14] = 't'; wav[15] = ' ';
        wav[16] = 16; wav[17] = 0; wav[18] = 0; wav[19] = 0;
        wav[20] = 1; wav[21] = 0;
        wav[22] = (byte) channels; wav[23] = 0;
        wav[24] = (byte) (sampleRate & 0xff);
        wav[25] = (byte) ((sampleRate >> 8) & 0xff);
        wav[26] = (byte) ((sampleRate >> 16) & 0xff);
        wav[27] = (byte) ((sampleRate >> 24) & 0xff);
        wav[28] = (byte) (byteRate & 0xff);
        wav[29] = (byte) ((byteRate >> 8) & 0xff);
        wav[30] = (byte) ((byteRate >> 16) & 0xff);
        wav[31] = (byte) ((byteRate >> 24) & 0xff);
        wav[32] = (byte) blockAlign; wav[33] = 0;
        wav[34] = (byte) bitsPerSample; wav[35] = 0;
        wav[36] = 'd'; wav[37] = 'a'; wav[38] = 't'; wav[39] = 'a';
        wav[40] = (byte) (dataSize & 0xff);
        wav[41] = (byte) ((dataSize >> 8) & 0xff);
        wav[42] = (byte) ((dataSize >> 16) & 0xff);
        wav[43] = (byte) ((dataSize >> 24) & 0xff);
        System.arraycopy(pcmData, 0, wav, 44, dataSize);
        return wav;
    }
}
