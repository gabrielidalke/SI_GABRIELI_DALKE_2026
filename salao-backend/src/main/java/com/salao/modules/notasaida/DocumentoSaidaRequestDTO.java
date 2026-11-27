package com.salao.modules.notasaida;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

// Nota de Saída e Nota de Serviço (frete, seguro, outras despesas, data de saída e transportadora só valem na de saída)
public record DocumentoSaidaRequestDTO(
        @NotBlank(message = "Informe número, série e modelo.")
        @Pattern(regexp = "\\d{1,3}", message = "Modelo deve ter só números (até 3 dígitos).") String modelo,
        @NotBlank(message = "Informe número, série e modelo.")
        @Pattern(regexp = "\\d{1,3}", message = "A Série da nota fiscal tem no máximo 3 dígitos (só números).") String serie,
        @NotBlank(message = "Informe número, série e modelo.")
        @Pattern(regexp = "\\d{1,9}", message = "Número da nota deve ter só números (até 9 dígitos).") String numero,
        @NotNull(message = "Selecione o cliente.") Long clienteId,
        @NotNull(message = "Informe a data de emissão.") LocalDate dataEmissao,
        LocalDate dataSaida,
        @Pattern(regexp = "CIF|FOB|OUT", message = "Tipo de frete deve ser CIF, FOB ou Outros") String tipoFrete,
        @PositiveOrZero(message = "Valor do frete não pode ser negativo") BigDecimal valorFrete,
        @PositiveOrZero(message = "Valor do seguro não pode ser negativo") BigDecimal valorSeguro,
        @PositiveOrZero(message = "Outras despesas não podem ser negativas") BigDecimal outrasDespesas,
        Long condicaoPagamentoId,
        Long transportadoraId,
        @Size(max = 500, message = "Observações devem ter no máximo 500 caracteres") String observacoes,
        @NotEmpty(message = "Adicione ao menos um item.") List<@Valid Item> itens
) {
    public record Item(
            @NotNull(message = "Selecione o item.") Long itemId,
            @NotNull(message = "Todos os itens devem possuir quantidade maior que zero.")
            @Positive(message = "Todos os itens devem possuir quantidade maior que zero.") Integer quantidade,
            @NotNull(message = "Informe o valor unitário.")
            @PositiveOrZero(message = "Informe o valor unitário.") BigDecimal valorUnitario,
            BigDecimal descontoPercentual,
            BigDecimal descontoUnitario // R$ por unidade; quando vem, manda sobre o percentual
    ) {}
}
