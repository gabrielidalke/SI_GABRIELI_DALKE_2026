package com.salao.modules.notasaida;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notas-saida")
@RequiredArgsConstructor
public class NotaSaidaController extends DocumentoSaidaController {

    private final NotaSaidaService service;

    @Override
    protected DocumentoSaidaService<?> service() {
        return service;
    }
}
