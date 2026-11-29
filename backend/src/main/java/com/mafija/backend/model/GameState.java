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
import java.util.function.BooleanSupplier;

public class GameState {

    public static final int ROLE_REVEAL_DURATION_SECONDS = 30;

    private final Clock clock;
    private final RoomSettings settings;

    private final Instant roleRevealDeadline;

    private final UUID gameId = UUID.randomUUID();

    private GamePhase phase;

    private int round;

    private final Map<UUID, Role> playerRoles;
    private final Map<UUID, Role> initialRoles;

    private final UUID executionerId;
    private UUID executionerTargetId;
    private int executionerTransformationRound;

    private final UUID mimicId;
    private UUID mimicTargetId;
    private boolean mimicTargetLocked;
    private LifeEvent mimicDeathInherited;
    private record Transformation(int round, GamePhase phase, boolean direct) {
        Transformation(int round, GamePhase phase) {
            this(round, phase, false);
        }

        boolean visibleDuring(int currentRound, GamePhase currentPhase) {
            return round == currentRound && (direct ? phase == currentPhase :
                    (phase == GamePhase.NIGHT && currentPhase == GamePhase.DAY_RESULTS)
                    || (phase == GamePhase.VOTING && currentPhase == GamePhase.VOTE_RESULTS));
        }
    }
    private final Map<UUID, Transformation> silencerTransformations = new HashMap<>();
    private Transformation mimicTransformation;
    private final List<LifeEvent> lifeEvents = new ArrayList<>();
    private final Map<UUID, LifeEvent> lastDeaths = new HashMap<>();
    private final Set<UUID> usedRevival = new HashSet<>();
    private final Map<UUID, Integer> successfulRevivals = new HashMap<>();
    private final Map<UUID, Integer> revivedRounds = new HashMap<>();
    private final Map<UUID, List<InvestigationResult>> detectiveReports = new HashMap<>();

    public enum DepartureStatus { PENDING, DEPARTED }

    private final Map<UUID, DepartureStatus> departures = new HashMap<>();

    public synchronized DepartureStatus departureStatus(UUID playerId) {
        return departures.get(playerId);
    }

    public synchronized boolean requestDeparture(UUID playerId) {
        if (!initialRoles.containsKey(playerId)) throw new IllegalArgumentException("Player is outside this game");
        return departures.putIfAbsent(playerId, DepartureStatus.PENDING) == null;
    }

    public synchronized boolean finalizeDepartures(List<Player> players) {
        Set<UUID> batch = new HashSet<>();
        for (Player player : players) {
            if (departures.replace(player.getId(), DepartureStatus.PENDING, DepartureStatus.DEPARTED)) {
                batch.add(player.getId());
                if (phase != GamePhase.GAME_OVER) player.setAlive(false);
            }
        }
        if (batch.isEmpty() || phase == GamePhase.GAME_OVER) return !batch.isEmpty();

        if (batch.contains(executionerId)) {
            executionerTargetId = null;
        } else if (batch.contains(executionerTargetId) && players.stream().anyMatch(player ->
                player.getId().equals(executionerId) && player.isAlive())) {
            var death = lastDeaths.get(executionerTargetId);
            boolean decidedByDayElimination = death != null && death.round() == round
                    && death.causes().contains(LifeEvent.DeathCause.DAY_ELIMINATION)
                    && (phase == GamePhase.VOTING || phase == GamePhase.VOTE_RESULTS);
            if (!decidedByDayElimination) {
                playerRoles.put(executionerId, Role.JESTER);
                executionerTargetId = null;
                executionerTransformationRound = round;
            }
        }
        if (batch.contains(mimicTargetId)) {
            mimicTargetId = null;
            mimicTargetLocked = true;
        }

        if (batch.contains(silencerPartnerId)) {
            GamePhase visiblePhase = switch (phase) {
                case ROLE_REVEAL, VOTE_RESULTS -> GamePhase.NIGHT;
                case NIGHT -> GamePhase.DAY_RESULTS;
                case DAY_RESULTS -> GamePhase.DISCUSSION;
                case DISCUSSION -> GamePhase.VOTING;
                case VOTING -> GamePhase.VOTE_RESULTS;
                case GAME_OVER -> GamePhase.GAME_OVER;
            };
            int visibleRound = phase == GamePhase.VOTE_RESULTS ? round + 1 : round;
            for (Player player : players) {
                UUID id = player.getId();
                if (player.isAlive() && playerRoles.get(id) == Role.SILENCER) {
                    playerRoles.put(id, Role.MAFIOSO);
                    silencerTransformations.put(id, new Transformation(visibleRound, visiblePhase, true));
                }
            }
        }
        return true;
    }

    public synchronized void finishAtDepartureBoundary(GameResult result) {
        if (phase != GamePhase.ROLE_REVEAL && phase != GamePhase.DISCUSSION) {
            throw new IllegalStateException("Departure victory is outside an early phase boundary");
        }
        if (result == null || result.round() != round) throw new IllegalArgumentException("Invalid departure result");
        gameResult = result;
        phase = GamePhase.GAME_OVER;
    }

    public synchronized void endAbandonedGame() {
        if (phase != GamePhase.GAME_OVER) {
            gameResult = new GameResult(Winner.DRAW, round, List.of());
            phase = GamePhase.GAME_OVER;
        }
    }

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
        this(players, roles, clock, fixedExecutionerTarget, null);
    }

    GameState(List<Player> players, List<Role> roles, Clock clock, UUID fixedExecutionerTarget, RoomSettings settings) {
        this.settings = settings;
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
        this.mimicId = playerRoles.entrySet().stream().filter(entry -> entry.getValue() == Role.MIMIC)
                .map(Map.Entry::getKey).findFirst().orElse(null);

        this.lockNonMafiaActionsDuringRunoff = roles.stream().anyMatch(role ->
                role == Role.CLEANER || role == Role.FRAMER || role == Role.INFORMANT
                        || role == Role.JOURNALIST || role == Role.HYPNOTIST || role == Role.JAILOR
                        || role == Role.SHERIFF || role == Role.SERIAL_KILLER || role == Role.EXECUTIONER
                        || role == Role.PRIEST || role == Role.MIMIC);

        this.silencerPartnerId =
                assignSilencerPartner();
    }

    public RoomSettings getSettings() {
        return settings;
    }

    public CustomRules getCustomRules() {
        return settings == null ? null : settings.customRules();
    }

    public boolean isDiscussionSkipDisabled() {
        return getCustomRules() != null && !getCustomRules().allowDiscussionSkip();
    }

    public boolean isEliminationSkipDisabled() {
        return getCustomRules() != null && !getCustomRules().allowEliminationSkip();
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

        boolean ownerAlive = !departures.containsKey(executionerId) &&
                players.stream().anyMatch(player -> player.getId().equals(executionerId) && player.isAlive());
        if (!ownerAlive) {
            executionerTargetId = null;
        } else if (nightDeaths.contains(executionerTargetId)) {
            playerRoles.put(executionerId, Role.JESTER);
            executionerTargetId = null;
            executionerTransformationRound = round;
        }
    }

    public synchronized boolean canChooseMimicTarget(UUID playerId) {
        return round == 1 && playerId.equals(mimicId) && !mimicTargetLocked;
    }

    public synchronized void lockMimicTarget(List<Player> players) {
        if (mimicId == null || mimicTargetLocked || round != 1) return;
        mimicTargetLocked = true;
        var eligible = players.stream().filter(Player::isAlive).map(Player::getId)
                .filter(id -> !id.equals(mimicId)).toList();
        UUID choice = parallelNightState.getSelectedTarget(mimicId, ParallelNightActionType.MIMIC_TARGET);
        if (choice != null && eligible.contains(choice)) {
            mimicTargetId = choice;
        } else if (!eligible.isEmpty()) {
            mimicTargetId = eligible.get(new SecureRandom().nextInt(eligible.size()));
        }
    }

    public synchronized UUID getMimicTarget(UUID playerId) {
        return playerId.equals(mimicId) && playerRoles.get(playerId) == Role.MIMIC ? mimicTargetId : null;
    }

    public synchronized void recordDeath(Player player, Set<LifeEvent.DeathCause> causes) {
        Role role = playerRoles.get(player.getId());
        if (!player.isAlive() || role == null) return;
        var death = new LifeEvent(player.getId(), round, phase, role, false, causes);
        lastDeaths.put(player.getId(), death);
        lifeEvents.add(death);
    }

    public synchronized LifeEvent getLastDeath(UUID playerId) {
        return lastDeaths.get(playerId);
    }

    public synchronized List<LifeEvent> getLifeEvents() {
        return List.copyOf(lifeEvents);
    }

    public synchronized boolean hasRevival(UUID id) {
        return playerRoles.get(id) == Role.PRIEST && !usedRevival.contains(id);
    }

    public synchronized boolean revive(UUID priestId, Player target) {
        if (phase != GamePhase.NIGHT || !hasRevival(priestId) || target.isAlive() || priestId.equals(target.getId())) {
            return false;
        }
        UUID id = target.getId();
        if (departures.containsKey(id)) return false;
        LifeEvent death = lastDeaths.get(id);
        if (death == null || (death.round() == round && death.phase() == GamePhase.NIGHT)) return false;

        Role role = death.role() == Role.SILENCER && playerRoles.get(id) == Role.MAFIOSO
                ? Role.MAFIOSO : death.role();
        if (role == Role.EXECUTIONER || (death.equals(mimicDeathInherited) && role.getTeam() == Team.TOWN)) {
            role = Role.CIVILIAN;
        } else if (death.equals(mimicDeathInherited) && role.isMafia()) {
            role = Role.MAFIOSO;
        }
        playerRoles.put(id, role);
        target.setAlive(true);
        usedRevival.add(priestId);
        successfulRevivals.put(priestId, round);
        revivedRounds.put(id, round);
        lifeEvents.add(new LifeEvent(id, round, phase, role, true, Set.of()));
        return true;
    }

    public synchronized void updateMimic(List<Player> players, Set<UUID> eliminated) {
        if (mimicTargetId == null || mimicTransformation != null || departures.containsKey(mimicId)
                || !eliminated.contains(mimicTargetId)
                || players.stream().noneMatch(player -> player.getId().equals(mimicId) && player.isAlive())) {
            return;
        }
        LifeEvent death = lastDeaths.get(mimicTargetId);
        if (death == null) return;

        playerRoles.put(mimicId, death.role());
        if (usedRevival.contains(mimicTargetId)) usedRevival.add(mimicId);
        if (spentSerialKillerShields.containsKey(mimicTargetId)) spentSerialKillerShields.put(mimicId, 0);
        mimicDeathInherited = death;
        mimicTransformation = new Transformation(round, phase);
        mimicTargetId = null;
    }

    public synchronized boolean hasMimicNotice(UUID id) {
        return id.equals(mimicId) && mimicTransformation != null
                && mimicTransformation.visibleDuring(round, phase);
    }

    public synchronized boolean hasSilencerTransformationNotice(UUID id) {
        Transformation transformation = silencerTransformations.get(id);
        return transformation != null && transformation.visibleDuring(round, phase);
    }

    public synchronized boolean hasRevivedNotice(UUID id) {
        return phase == GamePhase.DAY_RESULTS && Integer.valueOf(round).equals(revivedRounds.get(id));
    }

    public synchronized boolean hasPriestNotice(UUID id) {
        return phase == GamePhase.DAY_RESULTS && Integer.valueOf(round).equals(successfulRevivals.get(id));
    }

    public synchronized List<InvestigationResult> getDetectiveReports(UUID ownerId) {
        return List.copyOf(detectiveReports.getOrDefault(ownerId, List.of()));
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
        return processRoleRevealTimeout(() -> false);
    }

    public synchronized boolean processRoleRevealTimeout(BooleanSupplier finishAtBoundary) {
        if (phase != GamePhase.ROLE_REVEAL || clock.instant().isBefore(roleRevealDeadline)) {
            return false;
        }

        if (!finishAtBoundary.getAsBoolean()) startNight();
        return true;
    }

    public synchronized void markPlayerReady(
            UUID playerId
    ) {
        markPlayerReady(playerId, () -> false);
    }

    public synchronized void markPlayerReady(UUID playerId, BooleanSupplier finishAtBoundary) {

        if (!playerRoles.containsKey(playerId)) {

            throw new IllegalArgumentException(
                    "Player is not part of this game"
            );
        }

        if (phase != GamePhase.ROLE_REVEAL || processRoleRevealTimeout(finishAtBoundary)) {

            return;
        }

        readyPlayers.add(playerId);

        if (readyPlayers.size() == playerRoles.size()) {

            if (!finishAtBoundary.getAsBoolean()) startNight();
        }
    }

    private void startNight() {

        var rules = getCustomRules();
        parallelNightState = new ParallelNightState(round, clock, lockNonMafiaActionsDuringRunoff,
                rules == null ? ParallelNightState.DURATION_SECONDS : rules.nightSeconds());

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
        if (investigation != null) {
            detectiveReports.computeIfAbsent(investigation.detectiveId(), ignored -> new ArrayList<>()).add(investigation);
        }

        var rules = getCustomRules();
        this.dayState = new DayState(round, clock, rules == null ? DayState.VOTING_DURATION_SECONDS : rules.votingSeconds());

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
                                && playerRoles.get(silencerPartnerId) != null
                                && playerRoles.get(silencerPartnerId).isMafia()
                );

        if (partnerAlive) {

            return false;
        }

        boolean changed = false;

        for (Map.Entry<UUID, Role> entry :
                playerRoles.entrySet()) {

            if (entry.getValue() == Role.SILENCER) {

                entry.setValue(Role.MAFIOSO);
                silencerTransformations.put(entry.getKey(), new Transformation(round, phase));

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