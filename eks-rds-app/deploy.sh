#!/bin/bash
set -e

# Deployment script for EKS RDS App
# Reads config.yaml and substitutes variables into Kubernetes manifests

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/config.yaml"
TEMPLATES_DIR="${SCRIPT_DIR}/k8s/templates"
OUTPUT_DIR="${SCRIPT_DIR}/k8s/generated"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "🚀 EKS RDS App Deployment Script"
echo "================================"

# Check if yq is installed
if ! command -v yq &> /dev/null; then
    echo -e "${RED}❌ Error: yq is not installed${NC}"
    echo "Install with: brew install yq"
    exit 1
fi

# Check if config file exists
if [ ! -f "$CONFIG_FILE" ]; then
    echo -e "${RED}❌ Error: config.yaml not found${NC}"
    exit 1
fi

# Parse config.yaml
echo "📄 Reading configuration from config.yaml..."

export AWS_ACCOUNT_ID=$(yq '.aws.account_id' "$CONFIG_FILE")
export AWS_REGION=$(yq '.aws.region' "$CONFIG_FILE")
export CLUSTER_NAME=$(yq '.cluster.name' "$CONFIG_FILE")
export NAMESPACE=$(yq '.cluster.namespace' "$CONFIG_FILE")
export APP_NAME=$(yq '.app.name' "$CONFIG_FILE")
export REPLICAS=$(yq '.app.replicas' "$CONFIG_FILE")
export APP_PORT=$(yq '.app.port' "$CONFIG_FILE")
export DB_NAME=$(yq '.database.name' "$CONFIG_FILE")
export SECRETS_RDS_PATH=$(yq '.secrets.rds_path' "$CONFIG_FILE")
export SECRETS_GHCR_PATH=$(yq '.secrets.ghcr_path' "$CONFIG_FILE")
export SECRETS_BASE_PATH=$(yq '.secrets.base_path' "$CONFIG_FILE")
export SSM_BASE_PATH=$(yq '.ssm.base_path' "$CONFIG_FILE")
export SSM_UI_BACKGROUND_COLOR=$(yq '.ssm.ui_background_color' "$CONFIG_FILE")
export IRSA_ROLE_NAME=$(yq '.iam.role_name' "$CONFIG_FILE")
export SERVICE_ACCOUNT_NAME=$(yq '.iam.service_account' "$CONFIG_FILE")
export VPC_CIDR=$(yq '.network.vpc_cidr' "$CONFIG_FILE")
export INGRESS_HOSTNAME=$(yq '.ingress.hostname' "$CONFIG_FILE")
export ALB_SCHEME=$(yq '.ingress.annotations.alb_scheme' "$CONFIG_FILE")
export ALB_TARGET_TYPE=$(yq '.ingress.annotations.alb_target_type' "$CONFIG_FILE")
export ENVIRONMENT=$(echo "$CLUSTER_NAME" | grep -oE '(dev|staging|prod)' || echo "dev")

# Determine registry and image
REGISTRY_TYPE=$(yq '.registry.type' "$CONFIG_FILE")
if [ "$REGISTRY_TYPE" = "ghcr" ]; then
    export REGISTRY_URL=$(yq '.registry.ghcr.url' "$CONFIG_FILE")
    REGISTRY_REPO=$(yq '.registry.ghcr.repository' "$CONFIG_FILE")
    export IMAGE_PULL_SECRET_NAME=$(yq '.registry.ghcr.image_pull_secret' "$CONFIG_FILE")
else
    export REGISTRY_URL=$(yq '.registry.ecr.url' "$CONFIG_FILE")
    REGISTRY_REPO=$(yq '.registry.ecr.repository' "$CONFIG_FILE")
    export IMAGE_PULL_SECRET_NAME="ecr-secret"
fi
export CONTAINER_IMAGE="${REGISTRY_URL}/${REGISTRY_REPO}:latest"

# Validate required variables
echo "✅ Validating configuration..."
REQUIRED_VARS=(
    "AWS_ACCOUNT_ID" "AWS_REGION" "CLUSTER_NAME" "NAMESPACE" "APP_NAME"
    "DB_NAME" "SECRETS_RDS_PATH" "IRSA_ROLE_NAME" "SERVICE_ACCOUNT_NAME"
    "CONTAINER_IMAGE" "INGRESS_HOSTNAME"
)

for var in "${REQUIRED_VARS[@]}"; do
    if [ -z "${!var}" ] || [ "${!var}" = "null" ]; then
        echo -e "${RED}❌ Error: $var is not set${NC}"
        exit 1
    fi
done

echo -e "${GREEN}✅ Configuration validated${NC}"
echo ""
echo "Configuration Summary:"
echo "  AWS Account: $AWS_ACCOUNT_ID"
echo "  Region: $AWS_REGION"
echo "  Cluster: $CLUSTER_NAME"
echo "  Namespace: $NAMESPACE"
echo "  App Name: $APP_NAME"
echo "  Image: $CONTAINER_IMAGE"
echo "  Hostname: $INGRESS_HOSTNAME"
echo ""

# Create output directory
mkdir -p "$OUTPUT_DIR"

# Process templates
echo "🔄 Processing templates..."
for template in "$TEMPLATES_DIR"/*.yaml; do
    filename=$(basename "$template")
    output="$OUTPUT_DIR/$filename"
    
    echo "  Processing $filename..."
    envsubst < "$template" > "$output"
done

echo -e "${GREEN}✅ Templates processed${NC}"
echo ""

# Apply manifests
echo "☸️  Applying Kubernetes manifests..."
read -p "Apply to cluster $CLUSTER_NAME? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    kubectl apply -f "$OUTPUT_DIR/serviceaccount.yaml"
    kubectl apply -f "$OUTPUT_DIR/secretstore.yaml"
    kubectl apply -f "$OUTPUT_DIR/externalsecret.yaml"
    kubectl apply -f "$OUTPUT_DIR/ghcr-externalsecret.yaml"
    
    echo "⏳ Waiting for secrets to sync..."
    kubectl wait --for=condition=Ready externalsecret/rds-external-secret -n "$NAMESPACE" --timeout=120s || true
    kubectl wait --for=condition=Ready externalsecret/ghcr-credentials -n "$NAMESPACE" --timeout=120s || true
    
    kubectl apply -f "$OUTPUT_DIR/deployment.yaml"
    kubectl apply -f "$OUTPUT_DIR/service.yaml"
    kubectl apply -f "$OUTPUT_DIR/ingress.yaml"
    
    echo ""
    echo -e "${GREEN}✅ Deployment complete!${NC}"
    echo ""
    echo "📊 Checking deployment status..."
    kubectl rollout status deployment/"$APP_NAME" -n "$NAMESPACE" --timeout=300s
    
    echo ""
    echo "🌐 Getting application URL..."
    ALB_URL=$(kubectl get ingress "${APP_NAME}-ingress" -n "$NAMESPACE" -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || echo "pending")
    
    if [ "$ALB_URL" != "pending" ]; then
        echo -e "${GREEN}✅ Application available at:${NC}"
        echo "   http://$ALB_URL"
        echo "   http://$INGRESS_HOSTNAME (DNS may take a few minutes)"
    else
        echo -e "${YELLOW}⏳ ALB is being provisioned...${NC}"
        echo "   Check status with: kubectl get ingress ${APP_NAME}-ingress -n $NAMESPACE"
    fi
else
    echo "Deployment cancelled. Generated manifests are in: $OUTPUT_DIR"
fi
