package com.salao.modules.notasaida;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NotaServicoRepository extends JpaRepository<NotaServico, DocumentoSaidaId> {
    List<NotaServico> findAllByOrderByDataEmissaoDescCriadoEmDesc();
}
