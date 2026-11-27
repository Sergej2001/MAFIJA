package com.mafija.backend.model;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

public class GameState {

    public static final int ROLE_REVEAL_DURATION_SECONDS = 30;

    private final Clock clock;

    private final Instant roleRevealDeadline;

    private final UUID gameId = UUID.randomUUID();

    private GamePhase phase;

    private int round;

    private final Map<UUID, Role> playerRoles;
    private final Map<UUID, Role> initialRoles;

    private final UUID executionerId;
    private UUID executionerTargetId;
    private int executionerTransformationRound;

    private final Set<UUID> readyPlayers;

    private final UUID silencerPartnerId;

    private final boolean lockNonMafiaActionsDuringRunoff;

    private UUID previousJailTarget;

    private final Map<UUID, Integer> spentSerialKillerShields = new HashMap<>();

    private ParallelNightState parallelNightState;

    private NightResult nightResult;

    private InvestigationResult investigationResult;

    private final Map<UUID, List<InformantResult>> informantReports = new HashMap<>();

    private final Map<UUID, List<JournalistResult>> journalistReports = new HashMap<>();

    private DayState dayState;

    private GameResult gameResult;

    public GameState(
            List<Player> players,
            List<Role> roles
    ) {
        this(players, roles, Clock.systemUTC());
    }

    public GameState(List<Player> players, List<Role> roles, Clock clock) {
        this(players, roles, clock, null);
    }

    public GameState(List<Player> players, List<Role> roles, Clock clock, UUID fixedExecutionerTarget) {
        this.clock = Objects.requireNonNull(clock);
        this.roleRevealDeadline = clock.instant().plusSeconds(ROLE_REVEAL_DURATION_SECONDS);

        if (players.size() != roles.size()) {

            throw new IllegalArgumentException(
                    "Players and roles count must match"
            );
        }

        this.phase = GamePhase.ROLE_REVEAL;

        this.round = 1;

        this.playerRoles = new HashMap<>();

        this.readyPlayers = new HashSet<>();

        for (int i = 0; i < players.size(); i++) {

            playerRoles.put(
                    players.get(i).getId(),
                    roles.get(i)
            );
        }

        this.initialRoles = Map.copyOf(playerRoles);
        this.executionerId = playerRoles.entrySet().stream()
                .filter(entry -> entry.getValue() == Role.EXECUTIONER)
                .map(Map.Entry::getKey).findFirst().orElse(null);
        this.executionerTargetId = assignExecutionerTarget(fixedExecutionerTarget);

        this.lockNonMafiaActionsDuringRunoff = roles.stream().anyMatch(role ->
                role == Role.CLEANER || role == Role.FRAMER || role == Role.INFORMANT
                        || role == Role.JOURNALIST || role == Role.HYPNOTIST || role == Role.JAILOR
                        || role == Role.SHERIFF || role == Role.SERIAL_KILLER || role == Role.EXECUTIONER);

        this.silencerPartnerId =
                assignSilencerPartner();
    }

    private UUID assignExecutionerTarget(UUID fixedTarget) {
        if (executionerId == null && fixedTarget == null) return null;
        var candidates = playerRoles.entrySet().stream()
                .filter(entry -> entry.getValue().getTeam() == Team.TOWN)
                .map(Map.Entry::getKey).toList();
        if (executionerId == null || candidates.isEmpty()
                || (fixedTarget != null && !candidates.contains(fixedTarget))) {
            throw new IllegalArgumentException("Executioner requires a town target");
        }
        return fixedTarget != null ? fixedTarget : candidates.get(new SecureRandom().nextInt(candidates.size()));
    }

    public Role getInitialRole(UUID playerId) {
        return initialRoles.get(playerId);
    }

    public synchronized UUID getExecutionerTarget(UUID ownerId) {
        return ownerId.equals(executionerId) && playerRoles.get(ownerId) == Role.EXECUTIONER
                ? executionerTargetId : null;
    }

    public synchronized boolean executionerTransformedThisRound(UUID ownerId) {
        return ownerId.equals(executionerId) && executionerTransformationRound == round;
    }

    public synchronized void updateExecutionerObjective(List<Player> players, Set<UUID> nightDeaths) {
        if (executionerTargetId == null) return;

        boolean ownerAlive = players.stream().anyMatch(player -> player.getId().equals(executionerId) && player.isAlive());
        if (!ownerAlive) {
            executionerTargetId = null;
        } else if (nightDeaths.contains(executionerTargetId)) {
            playerRoles.put(executionerId, Role.JESTER);
            executionerTargetId = null;
            executionerTransformationRound = round;
        }
    }

    public UUID getGameId() {

        return gameId;
    }

    private UUID assignSilencerPartner() {

        if (!playerRoles.containsValue(Role.SILENCER)) {

            return null;
        }

        List<UUID> mafiaPlayers = playerRoles
                .entrySet()
                .stream()
                .filter(entry ->
                        entry.getValue().isMafia() && entry.getValue() != Role.SILENCER)
                .map(Map.Entry::getKey)
                .toList();

        if (mafiaPlayers.isEmpty()) {

            throw new IllegalStateException(
                    "Silencer requires a mafia partner"
            );
        }

        SecureRandom random = new SecureRandom();

        return mafiaPlayers.get(
                random.nextInt(mafiaPlayers.size())
        );
    }

    public synchronized GamePhase getPhase() {

        return phase;
    }

    public synchronized int getRound() {

        return round;
    }

    public synchronized Role getPlayerRole(
            UUID playerId
    ) {

        return playerRoles.get(playerId);
    }

    public synchronized UUID getSilencerPartnerId() {

        return silencerPartnerId;
    }

    public synchronized List<UUID> getMafiaPlayerIds() {

        return playerRoles.entrySet()
                .stream()
                .filter(entry ->
                        entry.getValue().isMafia())
                .map(Map.Entry::getKey)
                .toList();
    }

    public synchronized boolean isPlayerReady(
            UUID playerId
    ) {

        return readyPlayers.contains(playerId);
    }

    public synchronized int getReadyPlayerCount() {

        return readyPlayers.size();
    }

    public synchronized int getPlayerCount() {

        return playerRoles.size();
    }

    public synchronized ParallelNightState
    getParallelNightState() {

        return parallelNightState;
    }

    public synchronized NightResult getNightResult() {

        return nightResult;
    }

    public synchronized DayState getDayState() {

        return dayState;
    }

    public synchronized GameResult getGameResult() {

        return gameResult;
    }

    public synchronized InvestigationResult
    getInvestigationResult(UUID playerId) {

        if (investigationResult == null) {

            return null;
        }

        if (!investigationResult.detectiveId()
                .equals(playerId)) {

            return null;
        }

        return investigationResult;
    }

    public synchronized List<InformantResult> getInformantReports(UUID ownerId) {
        return List.copyOf(informantReports.getOrDefault(ownerId, List.of()));
    }

    public synchronized List<JournalistResult> getJournalistReports(UUID ownerId) {
        return List.copyOf(journalistReports.getOrDefault(ownerId, List.of()));
    }

    public synchronized boolean hasSerialKillerShield(UUID playerId) {
        return playerRoles.get(playerId) == Role.SERIAL_KILLER && !spentSerialKillerShields.containsKey(playerId);
    }

    public synchronized void spendSerialKillerShield(UUID playerId) {
        ensurePhase(GamePhase.NIGHT);
        spentSerialKillerShields.putIfAbsent(playerId, round);
    }

    public synchronized boolean spentSerialKillerShieldThisRound(UUID playerId) {
        return playerRoles.get(playerId) == Role.SERIAL_KILLER
                && Integer.valueOf(round).equals(spentSerialKillerShields.get(playerId));
    }

    public synchronized boolean hasNightBlockers() {
        return playerRoles.containsValue(Role.HYPNOTIST) || playerRoles.containsValue(Role.JAILOR);
    }

    public synchronized UUID getPreviousJailTarget() {
        return previousJailTarget;
    }

    public synchronized Instant getRoleRevealDeadline() {
        return phase == GamePhase.ROLE_REVEAL ? roleRevealDeadline : null;
    }

    public Instant getServerTime() {
        return clock.instant();
    }

    public synchronized boolean processRoleRevealTimeout() {
        if (phase != GamePhase.ROLE_REVEAL || clock.instant().isBefore(roleRevealDeadline)) {
            return false;
        }

        startNight();
        return true;
    }

    public synchronized void markPlayerReady(
            UUID playerId
    ) {

        if (!playerRoles.containsKey(playerId)) {

            throw new IllegalArgumentException(
                    "Player is not part of this game"
            );
        }

        if (phase != GamePhase.ROLE_REVEAL || processRoleRevealTimeout()) {

            return;
        }

        readyPlayers.add(playerId);

        if (readyPlayers.size() == playerRoles.size()) {

            startNight();
        }
    }

    private void startNight() {

        parallelNightState = new ParallelNightState(round, clock, lockNonMafiaActionsDuringRunoff);

        nightResult = null;

        investigationResult = null;

        dayState = null;

        phase = GamePhase.NIGHT;
    }

    public synchronized void completeParallelNight(
            NightResult result,
            InvestigationResult investigation
    ) {
        completeParallelNight(result, investigation, List.of(), List.of());
    }

    public synchronized void completeParallelNight(
            NightResult result,
            InvestigationResult investigation,
            List<InformantResult> reports,
            List<JournalistResult> comparisons
    ) {

        ensurePhase(GamePhase.NIGHT);

        if (parallelNightState == null
                || !parallelNightState.isCompleted()) {

            throw new IllegalStateException(
                    "Parallel night is not completed"
            );
        }

        if (result == null || result.round() != round) {

            throw new IllegalArgumentException(
                    "Invalid night result round"
            );
        }

        if (investigation != null
                && investigation.round() != round) {

            throw new IllegalArgumentException(
                    "Invalid investigation round"
            );
        }

        if (reports.stream().anyMatch(report -> report.round() != round)) {
            throw new IllegalArgumentException("Invalid informant report round");
        }

        if (comparisons.stream().anyMatch(report -> report.round() != round)) {
            throw new IllegalArgumentException("Invalid journalist report round");
        }

        for (JournalistResult comparison : comparisons) {
            journalistReports.computeIfAbsent(comparison.ownerId(), ignored -> new ArrayList<>()).add(comparison);
        }

        for (InformantResult report : reports) {
            informantReports.computeIfAbsent(report.ownerId(), ignored -> new ArrayList<>()).add(report);
        }

        this.previousJailTarget = parallelNightState.getJailedPlayer();
        this.nightResult = result;

        this.investigationResult = investigation;

        this.dayState = new DayState(round, clock);

        this.phase = GamePhase.DAY_RESULTS;
    }

    public synchronized void startDiscussion(
            int durationSeconds
    ) {

        ensurePhase(GamePhase.DAY_RESULTS);

        dayState.startDiscussion(durationSeconds);

        phase = GamePhase.DISCUSSION;
    }

    public synchronized void startVoting() {

        ensurePhase(GamePhase.DISCUSSION);

        if (!dayState.isExpired()) {

            throw new IllegalStateException(
                    "Discussion time has not expired"
            );
        }

        dayState.startVoting();

        phase = GamePhase.VOTING;
    }

    public synchronized void startVotingAfterDiscussionSkip(
            Set<UUID> alivePlayers
    ) {

        ensurePhase(GamePhase.DISCUSSION);

        if (!dayState.hasDiscussionSkipMajority(
                alivePlayers
        )) {

            throw new IllegalStateException(
                    "Discussion skip majority has not been reached"
            );
        }

        dayState.startVoting();

        phase = GamePhase.VOTING;
    }

    public synchronized void completeVoting(
            VoteResult result
    ) {

        ensurePhase(GamePhase.VOTING);

        dayState.completeVoting(result);

        phase = GamePhase.VOTE_RESULTS;
    }

    public synchronized void startNextNight() {

        ensurePhase(GamePhase.VOTE_RESULTS);

        if (!dayState.isExpired()) {

            throw new IllegalStateException(
                    "Vote results are still being displayed"
            );
        }

        if (gameResult != null) {

            throw new IllegalStateException(
                    "The game already has a winner"
            );
        }

        round++;

        startNight();
    }

    public synchronized void finishGame(
            GameResult result
    ) {

        if (phase != GamePhase.DAY_RESULTS &&
                phase != GamePhase.VOTE_RESULTS) {

            throw new IllegalStateException(
                    "Game cannot finish in current phase"
            );
        }

        if (result == null ||
                result.round() != round) {

            throw new IllegalArgumentException(
                    "Invalid game result"
            );
        }

        this.gameResult = result;

        this.phase = GamePhase.GAME_OVER;
    }

    public synchronized boolean updateSilencerRole(
            List<Player> players
    ) {

        if (silencerPartnerId == null) {

            return false;
        }

        boolean partnerAlive = players.stream()
                .anyMatch(player ->

                        player.getId().equals(
                                silencerPartnerId
                        ) && player.isAlive()
                );

        if (partnerAlive) {

            return false;
        }

        boolean changed = false;

        for (Map.Entry<UUID, Role> entry :
                playerRoles.entrySet()) {

            if (entry.getValue() == Role.SILENCER) {

                entry.setValue(Role.MAFIOSO);

                changed = true;
            }
        }

        return changed;
    }

    private void ensurePhase(
            GamePhase expected
    ) {

        if (phase != expected) {

            throw new IllegalStateException(
                    "Action is not available in current phase"
            );
        }
    }
}