package com.mafija.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record JoinRoomRequest(

        @NotBlank
        @Size(min = 2, max = 20)
        String nickname

) {
}