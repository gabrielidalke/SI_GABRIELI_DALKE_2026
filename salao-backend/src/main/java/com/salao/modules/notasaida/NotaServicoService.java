package com.salao.modules.notasaida;

import com.salao.modules.cliente.ClienteRepository;
import com.salao.modules.financeiro.ContasReceberRepository;
import com.salao.modules.log.LogSistemaService;
import com.salao.modules.pagamento.CondicaoPagamentoRepository;
import com.salao.modules.servico.ServicoRepository;
import org.springframework.stereotype.Service;

import java.util.List;

// Nota de Serviço: serviços prestados ao cliente; ao conferir gera as contas a receber (não mexe no estoque)
@Service
public class NotaServicoService extends DocumentoSaidaService<NotaServico> {

    private final NotaServicoRepository notas;
    private final ServicoRepository servicoRepository;

    public NotaServicoService(NotaServicoRepository notas, ClienteRepository clienteRepository,
                              CondicaoPagamentoRepository condicaoRepository, ContasReceberRepository contasReceberRepository,
                              LogSistemaService logService, ServicoRepository servicoRepository) {
        super(notas, clienteRepository, condicaoRepository, contasReceberRepository, logService);
        this.notas = notas;
        this.servicoRepository = servicoRepository;
    }

    @Override protected String tipo() { return "SERVICO"; }
    @Override protected String nomeNota() { return "Nota de Serviço"; }
    @Override protected String entidadeLog() { return "Notas de Serviço"; }
    @Override protected String nomeItens() { return "serviços"; }
    @Override protected NotaServico nova() { return new NotaServico(); }
    @Override protected List<NotaServico> todas() { return notas.findAllByOrderByDataEmissaoDescCriadoEmDesc(); }

    @Override
    protected String descricaoDoItem(Long itemId) {
        var servico = servicoRepository.findById(itemId)
                .orElseThrow(() -> new RuntimeException("Serviço não encontrado: " + itemId));
        if (!Boolean.TRUE.equals(servico.getAtivo()))
            throw new RuntimeException("O serviço " + servico.getNome() + " está inativo.");
        return servico.getNome();
    }
}
