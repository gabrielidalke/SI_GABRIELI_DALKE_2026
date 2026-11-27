package com.salao.modules.financeiro;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ContasReceberRepository extends JpaRepository<ContasReceber, Long> {
    List<ContasReceber> findByClienteId(Long clienteId);
    List<ContasReceber> findBySituacao(String situacao);

    // Contas geradas pela confirmação de uma Nota de Saída (PRODUTO) ou de Serviço (SERVICO)
    @Query("""
            select c from ContasReceber c
            where c.tipoNota = :tipo and c.notaModelo = :modelo and c.notaSerie = :serie
              and c.notaNumero = :numero and c.notaClienteId = :clienteId
            order by c.numeroParcela, c.id
            """)
    List<ContasReceber> findByNota(@Param("tipo") String tipo, @Param("modelo") String modelo, @Param("serie") String serie,
                                   @Param("numero") String numero, @Param("clienteId") Long clienteId);
}
