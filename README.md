🚀 Kubernetes Bare‑Metal Cluster (1 Control‑Plane + 2 Workers)
Avec Ingress NGINX, MetalLB, Helm, Docker Hub & GitHub Actions CI/CD
Ce guide décrit toutes les commandes nécessaires pour installer un cluster Kubernetes bare‑metal complet, reproductible, incluant :

1 Control‑Plane

2 Workers

Containerd
Flannel (CNI)
Helm
Ingress NGINX
MetalLB (LoadBalancer bare‑metal)
Docker Hub (build & push)
GitHub Actions (CI/CD)
Déploiement automatique via Helm

📦 1. Préparation des machines (CP + Workers)
Sur chaque machine :

bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl apt-transport-https ca-certificates gnupg lsb-release

Désactiver swap :

bash
sudo swapoff -a
sudo sed -i '/ swap / s/^/#/' /etc/fstab

Activer modules réseau :

bash
sudo modprobe overlay
sudo modprobe br_netfilter

Configurer sysctl :

bash
cat <<EOF | sudo tee /etc/sysctl.d/k8s.conf
net.bridge.bridge-nf-call-iptables = 1
net.bridge.bridge-nf-call-ip6tables = 1
net.ipv4.ip_forward = 1
EOF

sudo sysctl --system

🐳 2. Installer containerd

bash
sudo apt install -y containerd
sudo mkdir -p /etc/containerd
containerd config default | sudo tee /etc/containerd/config.toml
sudo systemctl restart containerd
sudo systemctl enable containerd

🔧 3. Installer Kubernetes (kubeadm, kubelet, kubectl)

bash
sudo curl -fsSL https://pkgs.k8s.io/core:/stable:/v1.30/deb/Release.key | sudo gpg --dearmor -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg
echo "deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v1.30/deb/ /" | sudo tee /etc/apt/sources.list.d/kubernetes.list

sudo apt update
sudo apt install -y kubelet kubeadm kubectl
sudo apt-mark hold kubelet kubeadm kubectl

🧠 4. Initialiser le Control‑Plane

bash
sudo kubeadm init --pod-network-cidr=192.168.0.0/16
Configurer kubectl :

bash
mkdir -p $HOME/.kube
sudo cp /etc/kubernetes/admin.conf $HOME/.kube/config
sudo chown $(id -u):$(id -g) $HOME/.kube/config

🌐 5. Installer Calico (CNI)

bash
kubectl apply -f https://raw.githubusercontent.com/projectcalico/calico/v3.27.2/manifests/calico.yaml

Vérifier que les pods Calico démarrent :

bash
kubectl get pods -n calico-system

Tu dois voir des pods comme :
calico-kube-controllers
calico-node
calico-typha (si activé)

🧩 6. Joindre les Workers

Sur le CP :

bash
kubeadm token create --print-join-command
Sur chaque worker :

bash
sudo kubeadm join <IP_CP>:6443 --token <token> --discovery-token-ca-cert-hash sha256:<hash>

🎛️ 7. Installer Helm

bash
curl https://raw.githubusercontent.com/helm/helm/master/scripts/get-helm-3 | bash
helm version

🌍 8. Installer Ingress NGINX

bash
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx
helm repo update

helm install ingress-nginx ingress-nginx/ingress-nginx \
  --namespace ingress-nginx \
  --create-namespace

📡 9. Installer MetalLB (LoadBalancer bare‑metal)

Installer MetalLB :

bash
kubectl apply -f https://raw.githubusercontent.com/metallb/metallb/v0.14.3/config/manifests/metallb-native.yaml
Créer la config :

bash
cat <<EOF > metallb-config.yaml
apiVersion: metallb.io/v1beta1
kind: IPAddressPool
metadata:
  name: default-pool
  namespace: metallb-system
spec:
  addresses:
    - 192.168.0.50-192.168.0.50

---
apiVersion: metallb.io/v1beta1
kind: L2Advertisement
metadata:
  name: default-advertisement
  namespace: metallb-system
spec: {}
EOF

kubectl apply -f metallb-config.yaml

Vérifier :

bash
kubectl get svc -n ingress-nginx

🏷️ 10. Configurer DNS local

Sur la machine cliente :

Code
192.168.0.50 site.local

🐳 11. Docker Hub (build & push)

Créer un repo Docker Hub : hellotickets
Créer un token Docker Hub.

🔐 12. Secrets GitHub
Dans GitHub → Settings → Secrets → Actions :

Secret	Valeur
DOCKERHUB_USERNAME	ton username
DOCKERHUB_TOKEN	ton token
KUBE_CONFIG	contenu du fichier ~/.kube/config

🤖 13. GitHub Actions (CI/CD)
Créer .github/workflows/deploy.yaml :

yaml
name: CI/CD

on:
  push:
    branches: [ "main" ]

jobs:
  build-and-deploy:
    runs-on: self-hosted

    steps:
      - name: Checkout code
        uses: actions/checkout@v3

      - name: Log in to Docker Hub
        run: echo "${{ secrets.DOCKERHUB_TOKEN }}" | docker login -u "${{ secrets.DOCKERHUB_USERNAME }}" --password-stdin

      - name: Build Docker image
        run: docker build -t ${{ secrets.DOCKERHUB_USERNAME }}/hellotickets:latest .

      - name: Push Docker image
        run: docker push ${{ secrets.DOCKERHUB_USERNAME }}/hellotickets:latest

      - name: Configure kubeconfig
        run: |
          mkdir -p ~/.kube
          echo "${{ secrets.KUBE_CONFIG }}" > ~/.kube/config

      - name: Deploy with Helm
        run: |
          helm upgrade --install hellotickets . \
            --set image.repository="${{ secrets.DOCKERHUB_USERNAME }}/hellotickets" \
            --set image.tag="latest"

🏃 14. Installer le runner GitHub Actions
Sur la machine runner :

bash
mkdir actions-runner && cd actions-runner
curl -o actions-runner-linux-x64.tar.gz -L https://github.com/actions/runner/releases/download/v2.317.0/actions-runner-linux-x64-2.317.0.tar.gz
tar xzf actions-runner-linux-x64.tar.gz
./config.sh --url https://github.com/<USER>/<REPO> --token <TOKEN>

Lancer :

bash
./run.sh
Ou en service :

bash
sudo ./svc.sh install
sudo ./svc.sh start

🚀 15. Déployer l’application

bash
helm upgrade --install hellotickets .

🔍 16. Vérifier

bash
kubectl get pods
kubectl get svc
kubectl get ingress

Tester :

bash
curl -H "Host: site.local" http://site.local

🎉 Fin
