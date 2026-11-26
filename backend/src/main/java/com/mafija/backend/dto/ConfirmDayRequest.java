package com.mafija.backend.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record ConfirmDayRequest(

        @NotNull
        @Min(1)
        Integer round

) {
}