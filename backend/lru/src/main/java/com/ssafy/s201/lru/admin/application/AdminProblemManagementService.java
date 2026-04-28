package com.ssafy.s201.lru.admin.application;

import com.ssafy.s201.lru.admin.infrastructure.repository.AdminAssetRepository;
import com.ssafy.s201.lru.admin.infrastructure.repository.AdminGameRepository;
import com.ssafy.s201.lru.admin.infrastructure.repository.AdminProblemRepository;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetVersionRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.AssetVersionResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.DomainRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.DomainResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.GameRequest;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.GameResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ProblemDetailResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ProblemListResponse;
import com.ssafy.s201.lru.admin.presentation.dto.AdminDtos.ProblemRequest;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminProblemManagementService {

    private final AdminGameRepository gameRepository;
    private final AdminProblemRepository problemRepository;
    private final AdminAssetRepository assetRepository;

    public AdminProblemManagementService(
            AdminGameRepository gameRepository,
            AdminProblemRepository problemRepository,
            AdminAssetRepository assetRepository
    ) {
        this.gameRepository = gameRepository;
        this.problemRepository = problemRepository;
        this.assetRepository = assetRepository;
    }

    @Transactional(readOnly = true)
    public List<DomainResponse> getDomains() {
        return gameRepository.findDomains();
    }

    @Transactional
    public DomainResponse createDomain(DomainRequest request) {
        long domainId = gameRepository.insertDomain(request);
        return gameRepository.findDomain(domainId);
    }

    @Transactional
    public DomainResponse updateDomain(long domainId, DomainRequest request) {
        gameRepository.updateDomain(domainId, request);
        return gameRepository.findDomain(domainId);
    }

    @Transactional
    public void deleteDomain(long domainId) {
        gameRepository.deleteDomain(domainId);
    }

    @Transactional(readOnly = true)
    public List<GameResponse> getGames() {
        return getGames(null);
    }

    @Transactional(readOnly = true)
    public List<GameResponse> getGames(Long domainId) {
        return gameRepository.findGames(domainId);
    }

    @Transactional
    public GameResponse createGame(GameRequest request) {
        long gameId = gameRepository.insertGame(request);
        return gameRepository.findGame(gameId);
    }

    @Transactional
    public GameResponse updateGame(long gameId, GameRequest request) {
        gameRepository.updateGame(gameId, request);
        return gameRepository.findGame(gameId);
    }

    @Transactional
    public void deleteGame(long gameId) {
        gameRepository.deleteGame(gameId);
    }

    @Transactional(readOnly = true)
    public List<ProblemListResponse> getProblems(Long gameId, String status) {
        return problemRepository.findProblems(gameId, status);
    }

    @Transactional(readOnly = true)
    public ProblemDetailResponse getProblem(long problemId) {
        return problemRepository.findProblem(problemId);
    }

    @Transactional
    public ProblemDetailResponse createProblem(ProblemRequest request) {
        long problemId = problemRepository.insertProblem(request);
        return problemRepository.findProblem(problemId);
    }

    @Transactional
    public ProblemDetailResponse updateProblem(long problemId, ProblemRequest request) {
        problemRepository.updateProblem(problemId, request);
        return problemRepository.findProblem(problemId);
    }

    @Transactional
    public void deleteProblem(long problemId) {
        problemRepository.deleteProblem(problemId);
    }

    @Transactional(readOnly = true)
    public List<AssetResponse> getAssets() {
        return assetRepository.findAssets();
    }

    @Transactional
    public List<AssetResponse> createAsset(AssetRequest request) {
        assetRepository.insertAsset(request);
        return assetRepository.findAssets();
    }

    @Transactional
    public List<AssetResponse> updateAsset(long assetId, AssetRequest request) {
        assetRepository.updateAsset(assetId, request);
        return assetRepository.findAssets();
    }

    @Transactional
    public void deleteAsset(long assetId) {
        assetRepository.deleteAsset(assetId);
    }

    @Transactional(readOnly = true)
    public List<AssetVersionResponse> getAssetVersions(Long assetId) {
        return assetRepository.findVersions(assetId);
    }

    @Transactional
    public List<AssetVersionResponse> createAssetVersion(AssetVersionRequest request) {
        assetRepository.insertVersion(request);
        return assetRepository.findVersions(request.assetId());
    }

    @Transactional
    public List<AssetVersionResponse> updateAssetVersion(long assetVersionId, AssetVersionRequest request) {
        assetRepository.updateVersion(assetVersionId, request);
        return assetRepository.findVersions(request.assetId());
    }

    @Transactional
    public void deleteAssetVersion(long assetVersionId) {
        assetRepository.deleteVersion(assetVersionId);
    }
}
