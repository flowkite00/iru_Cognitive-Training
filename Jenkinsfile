pipeline {
    agent any

    environment {
        BACKEND_DIR = 'backend/lru'
        EC2_DEPLOY_DIR = '/home/ubuntu/lru'
        JAR_NAME = 'app.jar'
    }

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Backend Test') {
            steps {
                dir("${BACKEND_DIR}") {
                    sh 'chmod +x mvnw'
                    sh './mvnw -q test'
                }
            }
        }

        stage('Build Jar') {
            steps {
                dir("${BACKEND_DIR}") {
                    sh './mvnw -q -DskipTests package'
                }
            }
        }

        stage('Deploy To EC2') {
            when {
                branch 'develop'
            }
            steps {
                withCredentials([
                    string(credentialsId: 'ec2-host', variable: 'EC2_HOST'),
                    sshUserPrivateKey(
                        credentialsId: 'ec2-ssh-key',
                        keyFileVariable: 'SSH_KEY',
                        usernameVariable: 'SSH_USER'
                    )
                ]) {
                    sh '''
                        scp -i "$SSH_KEY" -o StrictHostKeyChecking=no \
                        "$BACKEND_DIR/target/"*.jar \
                        "$SSH_USER@$EC2_HOST:$EC2_DEPLOY_DIR/$JAR_NAME"
                    '''

                    sh '''
                        ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no "$SSH_USER@$EC2_HOST" \
                        "cd $EC2_DEPLOY_DIR && \
                        sudo systemctl restart lru-backend && \
                        sudo systemctl status lru-backend --no-pager"
                    '''
                }
            }
        }
    }

    post {
        always {
            cleanWs()
        }
    }
}
