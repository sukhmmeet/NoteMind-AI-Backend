package com.dhaliwal.notemind.dto.flashCard.request;


import lombok.*;
import jakarta.validation.constraints.NotBlank;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class FlashCardRequestDto {
    @NotBlank
    private String question;
    @NotBlank
    private String answer;
}
