![imagem](prof-saulo-santos-game.png)
# Space Invaders 🚀

![JavaScript](https://img.shields.io/badge/javascript-%23323330.svg?style=flat&logo=javascript&logoColor=%23F7DF1E)
![HTML5](https://img.shields.io/badge/html5-%23E34F26.svg?style=flat&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/css3-%231572B6.svg?style=flat&logo=css3&logoColor=white)
![Vite](https://img.shields.io/badge/vite-%23646CFF.svg?style=flat&logo=vite&logoColor=white)
![ESLint](https://img.shields.io/badge/ESLint-4B32C3?style=flat&logo=eslint&logoColor=white)
![Prettier](https://img.shields.io/badge/prettier-%23F7B93E.svg?style=flat&logo=prettier&logoColor=black)
![GitHub Actions](https://img.shields.io/badge/github%20actions-%232671E5.svg?style=flat&logo=githubactions&logoColor=white)
![AWS](https://img.shields.io/badge/AWS-%23FF9900.svg?style=flat&logo=amazon-aws&logoColor=white)

Clone retro e fluido do Space Invaders com escalonamento puramente matemático no DOM, protegido num pipeline fechado (Repositório Stand-alone).

## 🛠 Arquitetura e Stack
- **Renderização Client:** HTML5 Canvas Context 2D
- **Sons Real-Time:** Web Audio API 
- **Bundler Node.js:** Vite
- **Code Quality:** ESLint FlatConfig
- **Gestão de Commits Seguros:** Husky e Lint-Staged
- **Pipeline de Integração Nuvem:** Script CI (`.github/workflows/ci.yml`)

## 🚀 Como Iniciar Localmente

Para rodar este pacote na sua máquina com servidor de módulos nativo:

1. **Inicialize a sua árvore local:**
   ```bash
   cd game4
   npm install
   ```
2. **Acorde o servidor Vite na porta de testes:**
   ```bash
   npm run dev
   ```

> ⚠️ **Atenção:** Ao ser migrado para o modelo Vite `type="module"`, tentar rodar abrindo duplamente o `index.html` não funcionará por bloqueio rígido do navegador. Utilize os comandos do pacote.

## 📦 Testes Clones à AWS

Execute:
```bash
npm run build
```
Uma pasta `/dist` compilará todos os assets e minificará o JavaScript pesado do jogo, gerando a versão final imutável preparada para o CloudFront.

## 📝 Autor

**Saulo Santos**

- GitHub: [https://github.com/Prof-Saulo-Santos](https://github.com/Prof-Saulo-Santos)
- LinkedIn: [https://www.linkedin.com/in/santossaulo/](https://www.linkedin.com/in/santossaulo/)
