package com.salao.modules.notasaida;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NotaSaidaRepository extends JpaRepository<NotaSaida, DocumentoSaidaId> {
    List<NotaSaida> findAllByOrderByDataEmissaoDescCriadoEmDesc();
}
