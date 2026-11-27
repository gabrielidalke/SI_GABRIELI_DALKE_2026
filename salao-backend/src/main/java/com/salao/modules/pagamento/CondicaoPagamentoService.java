package com.salao.modules.pagamento;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CondicaoPagamentoService {

    private final CondicaoPagamentoRepository repository;
    private final FormaPagamentoRepository formaPagamentoRepository;

    public List<CondicaoPagamentoResponseDTO> listar() {
        return repository.findAll().stream().map(CondicaoPagamentoResponseDTO::from).toList();
    }

    public CondicaoPagamentoResponseDTO buscarPorId(Long id) {
        return CondicaoPagamentoResponseDTO.from(buscarEntidade(id));
    }

    // Prévia "Gerar Parcelas": mesmo cálculo usado ao gerar as Contas a Pagar; não grava nada
    @Transactional(readOnly = true)
    public List<ParcelaPreviaDTO> previaParcelas(Long id, BigDecimal valor, java.time.LocalDate dataBase) {
        if (valor == null || valor.signum() <= 0)
            throw new RuntimeException("O valor total deve ser maior que zero para gerar as parcelas.");
        if (dataBase == null)
            throw new RuntimeException("Informe a data de emissão para gerar as parcelas.");
        return GeradorParcelas.calcular(buscarEntidade(id), valor, dataBase).stream()
                .map(ParcelaPreviaDTO::from).toList();
    }

    @Transactional
    public CondicaoPagamentoResponseDTO criar(CondicaoPagamentoRequestDTO dto) {
        if (repository.existsByCondicao(dto.condicao()))
            throw new RuntimeException("Condição de pagamento já cadastrada");
        validarSomaPercentuais(dto.parcelas());
        var cp = CondicaoPagamento.builder()
                .condicao(dto.condicao())
                .multa(dto.multa() != null ? dto.multa() : BigDecimal.ZERO)
                .juro(dto.juro() != null ? dto.juro() : BigDecimal.ZERO)
                .desconto(dto.desconto() != null ? dto.desconto() : BigDecimal.ZERO)
                .ativo(dto.ativo() != null ? dto.ativo() : true)
                .build();
        adicionarParcelas(cp, dto.parcelas());
        return CondicaoPagamentoResponseDTO.from(repository.save(cp));
    }

    @Transactional
    public CondicaoPagamentoResponseDTO atualizar(Long id, CondicaoPagamentoRequestDTO dto) {
        validarSomaPercentuais(dto.parcelas());
        var cp = buscarEntidade(id);
        cp.setCondicao(dto.condicao());
        if (dto.multa() != null) cp.setMulta(dto.multa());
        if (dto.juro() != null) cp.setJuro(dto.juro());
        if (dto.desconto() != null) cp.setDesconto(dto.desconto());
        if (dto.ativo() != null) cp.setAtivo(dto.ativo());
        cp.getParcelas().clear();
        adicionarParcelas(cp, dto.parcelas());
        return CondicaoPagamentoResponseDTO.from(repository.save(cp));
    }

    public void deletar(Long id) {
        buscarEntidade(id);
        repository.deleteById(id);
    }

    private void adicionarParcelas(CondicaoPagamento cp, List<ParcelaRequestDTO> dtos) {
        if (dtos == null) return;
        dtos.forEach(p -> {
            var parcela = Parcela.builder()
                    .numeroParcela(p.numeroParcela())
                    .diasVencimento(p.diasVencimento())
                    .percentual(p.percentual() != null ? p.percentual() : BigDecimal.ZERO)
                    .ativo(p.ativo() != null ? p.ativo() : true)
                    .formaPagamento(resolveFormaPagamento(p.formaPagamentoId()))
                    .condicaoPagamento(cp)
                    .build();
            cp.getParcelas().add(parcela);
        });
    }

    private FormaPagamento resolveFormaPagamento(Long id) {
        if (id == null) return null;
        return formaPagamentoRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Forma de pagamento não encontrada"));
    }

    private void validarSomaPercentuais(List<ParcelaRequestDTO> parcelas) {
        if (parcelas == null || parcelas.isEmpty())
            throw new RuntimeException("Adicione pelo menos uma parcela.");
        BigDecimal soma = parcelas.stream()
                .map(p -> p.percentual() != null ? p.percentual() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (soma.compareTo(BigDecimal.valueOf(100)) != 0)
            throw new RuntimeException("A soma dos percentuais das parcelas deve ser exatamente 100% (atual: " + soma + "%).");
        // na ordem das parcelas, cada vencimento tem que ser depois do anterior (30, 60, 90...)
        for (int i = 1; i < parcelas.size(); i++) {
            Integer anterior = parcelas.get(i - 1).diasVencimento();
            Integer atual = parcelas.get(i).diasVencimento();
            if (anterior != null && atual != null && atual <= anterior)
                throw new RuntimeException("Os dias das parcelas devem estar em ordem crescente.");
        }
    }

    private CondicaoPagamento buscarEntidade(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Condição de pagamento não encontrada"));
    }
}
