package com.salao.modules.financeiro;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record ContaPagarAvulsaResumoDTO(
        Long fornecedorId,
        String fornecedorNome,
        String modelo,
        String serie,
        String numero,
        LocalDate dataEmissao,
        BigDecimal valorTotal,
        int totalParcelas,
        long parcelasPagas,
        String situacao,
        String observacoes,
        List<ContasPagarResponseDTO> parcelas
) {}
