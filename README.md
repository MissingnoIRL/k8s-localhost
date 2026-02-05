Objectif
Ce projet a pour but de déployer une application web de type ticketing sur un cluster Kubernetes.
Il s’inscrit dans un contexte d’apprentissage et vise à mettre en pratique :
La conteneurisation d’une application
La création et la gestion de Kubernetes
L’utilisation de GitHub comme plateforme d’hébergement et d’intégration
Le déploiement automatisé via CI/CD

Architecture du projet
L’application est composée des éléments suivants :
Frontend / Backend : Application web de ticketing (pseudo-ticketing)
Docker : Image conteneurisée pour l’application

Kubernetes :
Deployments
Services
Ingress

GitHub :
Hébergement du code source
Actions CI/CD

Axes d’amélioration :
Ajout d’une base de données persistante
Intégration de Memcached
Mise en place de RabbitMQ 
Ajout d’un système de logs centralisés
Ajout de fonctionnalités (siteweb)
Interface compatiblité mobile