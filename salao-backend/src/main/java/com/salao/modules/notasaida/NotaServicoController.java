package com.salao.modules.notasaida;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notas-servico")
@RequiredArgsConstructor
public class NotaServicoController extends DocumentoSaidaController {

    private final NotaServicoService service;

    @Override
    protected DocumentoSaidaService<?> service() {
        return service;
    }
}
