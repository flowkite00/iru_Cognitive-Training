package com.ssafy.s201.lru.admin.presentation;

import com.ssafy.s201.lru.admin.application.AdminProblemManagementService;
import com.ssafy.s201.lru.admin.application.AdminS3AssetUploadService;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetUploadResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetVersionRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetVersionResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.DomainRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.DomainResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.GameRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.GameResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ProblemDetailResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ProblemListResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ProblemRequest;
import com.ssafy.s201.lru.global.exception.BusinessException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/admin")
public class AdminProblemManagementController {

    private final AdminProblemManagementService service;
    private final AdminS3AssetUploadService s3AssetUploadService;

    public AdminProblemManagementController(
            AdminProblemManagementService service,
            AdminS3AssetUploadService s3AssetUploadService
    ) {
        this.service = service;
        this.s3AssetUploadService = s3AssetUploadService;
    }

    @GetMapping("/game-domains")
    public List<DomainResponse> getDomains() {
        return service.getDomains();
    }

    @PostMapping("/game-domains")
    public DomainResponse createDomain(@RequestBody DomainRequest request) {
        return call(() -> service.createDomain(request));
    }

    @PutMapping("/game-domains/{domainId}")
    public DomainResponse updateDomain(@PathVariable long domainId, @RequestBody DomainRequest request) {
        return call(() -> service.updateDomain(domainId, request));
    }

    @DeleteMapping("/game-domains/{domainId}")
    public void deleteDomain(@PathVariable long domainId) {
        callVoid(() -> service.deleteDomain(domainId));
    }

    @GetMapping("/games")
    public List<GameResponse> getGames(@RequestParam(required = false) Long domainId) {
        return service.getGames(domainId);
    }

    @PostMapping("/games")
    public GameResponse createGame(@RequestBody GameRequest request) {
        return call(() -> service.createGame(request));
    }

    @PutMapping("/games/{gameId}")
    public GameResponse updateGame(@PathVariable long gameId, @RequestBody GameRequest request) {
        return call(() -> service.updateGame(gameId, request));
    }

    @DeleteMapping("/games/{gameId}")
    public void deleteGame(@PathVariable long gameId) {
        callVoid(() -> service.deleteGame(gameId));
    }

    @GetMapping("/problems")
    public List<ProblemListResponse> getProblems(
            @RequestParam(required = false) Long gameId,
            @RequestParam(required = false) String status
    ) {
        return service.getProblems(gameId, status);
    }

    @GetMapping("/problems/{problemId}")
    public ProblemDetailResponse getProblem(@PathVariable long problemId) {
        return call(() -> service.getProblem(problemId));
    }

    @PostMapping("/problems")
    public ProblemDetailResponse createProblem(@RequestBody ProblemRequest request) {
        return call(() -> service.createProblem(request));
    }

    @PutMapping("/problems/{problemId}")
    public ProblemDetailResponse updateProblem(@PathVariable long problemId, @RequestBody ProblemRequest request) {
        return call(() -> service.updateProblem(problemId, request));
    }

    @DeleteMapping("/problems/{problemId}")
    public void deleteProblem(@PathVariable long problemId) {
        callVoid(() -> service.deleteProblem(problemId));
    }

    @GetMapping("/assets")
    public List<AssetResponse> getAssets() {
        return service.getAssets();
    }

    @PostMapping("/assets/upload")
    public AssetUploadResponse uploadAsset(
            @RequestParam MultipartFile file,
            @RequestParam(required = false) Long assetId,
            @RequestParam(defaultValue = "COMMON") String targetType,
            @RequestParam Long gameId,
            @RequestParam(required = false) Long problemId,
            @RequestParam(required = false) Long choiceId,
            @RequestParam String assetRole,
            @RequestParam(defaultValue = "IMAGE") String assetType,
            @RequestParam(required = false) Long createdByAdminId
    ) {
        return call(() -> s3AssetUploadService.upload(
                file,
                assetId,
                targetType,
                gameId,
                problemId,
                choiceId,
                assetRole,
                assetType,
                createdByAdminId
        ));
    }

    @PostMapping("/assets")
    public List<AssetResponse> createAsset(@RequestBody AssetRequest request) {
        return call(() -> service.createAsset(request));
    }

    @PutMapping("/assets/{assetId}")
    public List<AssetResponse> updateAsset(@PathVariable long assetId, @RequestBody AssetRequest request) {
        return call(() -> service.updateAsset(assetId, request));
    }

    @DeleteMapping("/assets/{assetId}")
    public void deleteAsset(@PathVariable long assetId) {
        callVoid(() -> service.deleteAsset(assetId));
    }

    @GetMapping("/asset-versions")
    public List<AssetVersionResponse> getAssetVersions(@RequestParam(required = false) Long assetId) {
        return service.getAssetVersions(assetId);
    }

    @PostMapping("/asset-versions")
    public List<AssetVersionResponse> createAssetVersion(@RequestBody AssetVersionRequest request) {
        return call(() -> service.createAssetVersion(request));
    }

    @PutMapping("/asset-versions/{assetVersionId}")
    public List<AssetVersionResponse> updateAssetVersion(
            @PathVariable long assetVersionId,
            @RequestBody AssetVersionRequest request
    ) {
        return call(() -> service.updateAssetVersion(assetVersionId, request));
    }

    @DeleteMapping("/asset-versions/{assetVersionId}")
    public void deleteAssetVersion(@PathVariable long assetVersionId) {
        callVoid(() -> service.deleteAssetVersion(assetVersionId));
    }

    private <T> T call(ControllerCall<T> call) {
        try {
            return call.invoke();
        } catch (IllegalArgumentException exception) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "ADMIN_BAD_REQUEST", exception.getMessage(), List.of());
        }
    }

    private void callVoid(ControllerVoidCall call) {
        try {
            call.invoke();
        } catch (IllegalArgumentException exception) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "ADMIN_BAD_REQUEST", exception.getMessage(), List.of());
        }
    }

    private interface ControllerCall<T> {
        T invoke();
    }

    private interface ControllerVoidCall {
        void invoke();
    }
}
