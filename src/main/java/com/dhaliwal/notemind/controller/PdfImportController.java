package com.dhaliwal.notemind.controller;

import com.dhaliwal.notemind.dto.ApiResponse;
import com.dhaliwal.notemind.exception.InvalidNoteException;
import com.dhaliwal.notemind.service.PdfTextService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@RestController
@RequiredArgsConstructor
public class PdfImportController {
    private final PdfTextService extractor;

    @PostMapping(value = "/notes/import/pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<PdfTextService.Draft> extract(@RequestPart(value = "file", required = false) MultipartFile file) {
        if (file == null || file.isEmpty() || file.getSize() > 10L * 1024 * 1024) {
            throw new InvalidNoteException("Choose a non-empty PDF up to 10 MB.");
        }
        try {
            return ApiResponse.success(extractor.extract(file.getOriginalFilename(), file.getBytes()));
        } catch (IOException ex) {
            throw new InvalidNoteException("Could not read this upload.");
        }
    }
}
