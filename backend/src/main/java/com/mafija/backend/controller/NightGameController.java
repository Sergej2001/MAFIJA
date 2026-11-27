package com.mafija.backend.controller;

import com.mafija.backend.dto.*;

import com.mafija.backend.service.NightGameService;
import com.mafija.backend.service.ParallelNightGameService;

import jakarta.validation.Valid;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rooms/{code}/game")
public class NightGameController {

    private final NightGameService nightGameService;

    private final ParallelNightGameService parallelNightGameService;

    public NightGameController(

            NightGameService nightGameService,

            ParallelNightGameService parallelNightGameService

    ) {

        this.nightGameService = nightGameService;

        this.parallelNightGameService =
                parallelNightGameService;
    }

    @GetMapping("/night")
    public ResponseEntity<ParallelNightResponse> getNightAction(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String token

    ) {

        return ResponseEntity.ok()

                .cacheControl(CacheControl.noStore())

                .body(
                        parallelNightGameService.getNightAction(
                                code,
                                token
                        )
                );
    }

    @PostMapping("/night/action")
    public ResponseEntity<ParallelNightResponse> submitNightAction(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String token,

            @Valid
            @RequestBody
            ParallelNightActionRequest request

    ) {

        return ResponseEntity.ok()

                .cacheControl(CacheControl.noStore())

                .body(
                        parallelNightGameService.submitNightAction(
                                code,
                                token,
                                request
                        )
                );
    }

    @GetMapping("/night/result")
    public ResponseEntity<NightResultResponse> getNightResult(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String token

    ) {

        return ResponseEntity.ok()

                .cacheControl(CacheControl.noStore())

                .body(
                        nightGameService.getNightResult(
                                code,
                                token
                        )
                );
    }

    @GetMapping("/night/investigation")
    public ResponseEntity<InvestigationResponse> getInvestigation(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String token

    ) {

        return ResponseEntity.ok()

                .cacheControl(CacheControl.noStore())

                .body(
                        nightGameService.getInvestigation(
                                code,
                                token
                        )
                );
    }
    @GetMapping("/night/informant-reports")
    public ResponseEntity<InformantReportsResponse> getInformantReports(
            @PathVariable String code,
            @RequestHeader(value = "X-Session-Token", required = false) String token
    ) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(nightGameService.getInformantReports(code, token));
    }

    @GetMapping("/night/journalist-reports")
    public ResponseEntity<JournalistReportsResponse> getJournalistReports(
            @PathVariable String code,
            @RequestHeader(value = "X-Session-Token", required = false) String token
    ) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(nightGameService.getJournalistReports(code, token));
    }

    @GetMapping("/night/detective-reports")
    public ResponseEntity<DetectiveReportsResponse> getDetectiveReports(
            @PathVariable String code,
            @RequestHeader(value = "X-Session-Token", required = false) String token
    ) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(nightGameService.getDetectiveReports(code, token));
    }
}