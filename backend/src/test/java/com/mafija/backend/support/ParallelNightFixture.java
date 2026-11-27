package com.mafija.backend.support;

import com.mafija.backend.model.Room;
import com.mafija.backend.service.ParallelNightActionService;
import com.mafija.backend.service.ParallelNightResolutionService;
import com.mafija.backend.service.ParallelNightRulesService;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.assertTrue;

public final class ParallelNightFixture extends Clock {

    private Instant now = Instant.EPOCH;

    @Override
    public Instant instant() {
        return now;
    }

    @Override
    public ZoneId getZone() {
        return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
        return Clock.fixed(now, zone);
    }

    public void finish(Room room) {
        now = room.getGameState().getParallelNightState().getDeadline();
        assertTrue(new ParallelNightActionService(new ParallelNightRulesService()).processDeadline(room));
        assertTrue(new ParallelNightResolutionService().resolveNight(room));
    }

    public void advanceTo(Instant instant) {
        now = instant;
    }
}
