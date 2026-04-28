package com.ssafy.s201.lru.app.application;

import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;

@Service
public class GameAssetUrlService {

    private final S3Presigner s3Presigner;
    private final Duration signatureDuration;

    public GameAssetUrlService(
            S3Presigner s3Presigner,
            @Value("${aws.s3.presigned-url-duration-minutes:60}") long presignedUrlDurationMinutes
    ) {
        this.s3Presigner = s3Presigner;
        this.signatureDuration = Duration.ofMinutes(Math.max(1, presignedUrlDurationMinutes));
    }

    public String getImageUrl(String bucketName, String objectKey) {
        if (bucketName == null || bucketName.isBlank() || objectKey == null || objectKey.isBlank()) {
            return "";
        }

        GetObjectRequest getObjectRequest = GetObjectRequest.builder()
                .bucket(bucketName)
                .key(objectKey)
                .build();
        GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
                .signatureDuration(signatureDuration)
                .getObjectRequest(getObjectRequest)
                .build();

        return s3Presigner.presignGetObject(presignRequest).url().toString();
    }
}
