package com.ssafy.s201.lru;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@EnableAsync
@SpringBootApplication
public class LruApplication {

	public static void main(String[] args) {
		SpringApplication.run(LruApplication.class, args);
	}

}
