#!/bin/bash
# Setup inicial do EC2 (Amazon Linux 2023 ou Ubuntu 22.04)
# Roda uma vez após provisionar a instância.
set -e

# ── Docker ──────────────────────────────────────────────────────────────────
if ! command -v docker &>/dev/null; then
  if command -v apt-get &>/dev/null; then
    sudo apt-get update -y
    sudo apt-get install -y docker.io awscli
    sudo systemctl enable --now docker
    sudo usermod -aG docker "$USER"
  else
    sudo yum update -y
    sudo yum install -y docker aws-cli
    sudo systemctl enable --now docker
    sudo usermod -aG docker "$USER"
  fi
  echo "Docker instalado. Faça logout e login novamente para aplicar o grupo."
fi

# ── Diretório da aplicação ───────────────────────────────────────────────────
sudo mkdir -p /opt/focusflow
sudo chown "$USER":"$USER" /opt/focusflow

# ── Arquivo .env de produção ─────────────────────────────────────────────────
ENV_FILE=/opt/focusflow/.env
if [ ! -f "$ENV_FILE" ]; then
  cat > "$ENV_FILE" <<'EOF'
DATABASE_URL=postgresql://USER:PASSWORD@RDS_ENDPOINT:5432/focusflow
JWT_SECRET=troque-por-um-secret-forte
JWT_EXPIRES_IN=7d
PORT=3000
S3_BUCKET=focusflow-avatars
S3_REGION=us-east-1
S3_ACCESS_KEY=AKIAXXXXXXXXXXXXXXXX
S3_SECRET_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
EOF
  chmod 600 "$ENV_FILE"
  echo ".env criado em $ENV_FILE — preencha os valores antes do primeiro deploy."
else
  echo ".env já existe em $ENV_FILE"
fi

echo ""
echo "Setup concluído. Próximos passos:"
echo "  1. Preencha /opt/focusflow/.env com os valores reais"
echo "  2. Configure os GitHub Secrets (veja README)"
echo "  3. Faça push para main — o workflow cuida do resto"
